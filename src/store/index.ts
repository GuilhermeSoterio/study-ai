import { create } from 'zustand'
import { supabase } from '@/lib/supabase'
import { backendApi } from '@/lib/backendApi'
import { DEFAULT_CONFIG, DEFAULT_DISC, DEFAULT_BANCAS } from './defaults'
import { BACEN_DISC, BACEN_MAT_LEVELS } from '@/lib/skillTreeBacen'
import { SEFAZ_DISC } from '@/lib/skillTreeSefaz'
import { SEEDF_DISC } from '@/lib/skillTreeSeedf'
import { COFEN_DISC } from '@/lib/skillTreeCofen'
import { CONFEF_DISC } from '@/lib/skillTreeConfef'
import { APOIO_DISC } from '@/lib/skillTreeApoio'
import type { TNode } from '@/components/personagem/types'
import type { CharacterData, Session, SessionStat, StatsReset, MatLevels, Questao } from '@/types'
import { createAuthSlice }       from './slices/authSlice'
import { createSessionsSlice }   from './slices/sessionsSlice'
import { createRankCardsSlice }  from './slices/rankCardsSlice'
import { createConceitosSlice }  from './slices/conceitosSlice'
import { buildCanon, canonRows, dedupeNames, nameKey } from '@/lib/nameCanon'
import { createConfigSlice }     from './slices/configSlice'
import { createPurgeSlice }      from './slices/purgeSlice'
import { createResetsSlice }     from './slices/resetsSlice'
import { createUiSlice }         from './slices/uiSlice'
import { createQuestoesSlice }   from './slices/questoesSlice'
import { createQuestionDecksSlice } from './slices/questionDecksSlice'
import { toast }                 from './toastStore'
import type { AppState } from './types'

let realtimeChannel: ReturnType<typeof supabase.channel> | null = null
let lastSyncTs = Date.now()
let visibilityListenerAttached = false

export { type AppState }

// O PostgREST corta a resposta no "Max rows" do projeto (1000 por padrão), então
// um select sem paginação silenciosamente descarta o excedente — e, sem ORDER BY,
// o que sobra são as linhas mais antigas. As estatísticas por matéria e a árvore
// de habilidades leem `sessionStats`, logo precisam da série completa.
async function fetchAllSessionStats(userId: string): Promise<{ data: SessionStat[] }> {
  const PAGE = 1000
  const MAX_PAGES = 50 // trava de segurança: 50k sessões
  const all: SessionStat[] = []

  for (let page = 0; page < MAX_PAGES; page++) {
    const { data, error } = await supabase
      .from('sessions')
      .select('id,date,total,correct,disc,mat,tema')
      .eq('user_id', userId)
      .order('ts', { ascending: false })
      .range(all.length, all.length + PAGE - 1)

    if (error) {
      console.error('[sessionStats] falha ao paginar:', error.message)
      break
    }
    if (!data || data.length === 0) break
    all.push(...(data as SessionStat[]))
    // Não paramos em `data.length < PAGE`: o teto do servidor pode ser menor que
    // PAGE, e aí uma página curta ainda não significa fim dos dados.
  }

  return { data: all }
}

// Níveis padrão do código + os salvos pelo usuário (os salvos vencem).
function mergeMatLevels(defaults: MatLevels, saved: MatLevels): MatLevels {
  const out: MatLevels = {}
  for (const disc of new Set([...Object.keys(defaults), ...Object.keys(saved)])) {
    out[disc] = { ...(defaults[disc] ?? {}), ...(saved[disc] ?? {}) }
  }
  return out
}

function discFromTree(nodes: TNode[]): Record<string, string[]> {
  const map: Record<string, string[]> = {}
  function walk(node: TNode) {
    if (node.disc && node.mat) {
      if (!map[node.disc]) map[node.disc] = []
      if (!map[node.disc].includes(node.mat)) map[node.disc].push(node.mat)
    }
    node.children?.forEach(walk)
  }
  nodes.forEach(walk)
  return map
}

// Normaliza chaves de disc para bater com as formas canônicas (DEFAULT_DISC ou treeDisc),
// evitando duplicatas por diferença de capitalização ("Direito constitucional" vs "Direito Constitucional").
function canonicalizeDiscKeys(
  data: Record<string, string[]>,
  canonical: Record<string, string[]>,
): Record<string, string[]> {
  const normToCanon = new Map<string, string>()
  for (const k of Object.keys(canonical)) {
    normToCanon.set(nameKey(k), k)
  }
  const result: Record<string, string[]> = {}
  for (const [k, mats] of Object.entries(data)) {
    const canon = normToCanon.get(nameKey(k)) ?? k
    result[canon] = dedupeNames([...(result[canon] ?? []), ...mats])
  }
  return result
}

// Mescla treeDisc (fonte primária) com extra (disciplines ou DEFAULT_DISC):
// - disciplinas que só existem em extra são adicionadas ao resultado
// - disciplinas presentes em ambos: mantém as matérias do tree e acrescenta as de extra que faltarem
function mergeDisc(
  tree: Record<string, string[]>,
  extra: Record<string, string[]> | null,
): Record<string, string[]> {
  if (!extra || Object.keys(extra).length === 0) return tree
  const normTreeKeys = new Map<string, string>()
  for (const k of Object.keys(tree)) normTreeKeys.set(nameKey(k), k)

  const result: Record<string, string[]> = { ...tree }
  for (const [k, mats] of Object.entries(extra)) {
    const canon = normTreeKeys.get(nameKey(k))
    if (canon) {
      // disciplina já existe no tree: só acrescenta matérias ausentes
      // (sem diferenciar maiúsculas: "funções do estado" = "Funções do Estado")
      result[canon] = dedupeNames([...result[canon], ...mats])
    } else {
      // disciplina exclusiva do extra: adiciona inteira
      result[k] = dedupeNames(mats)
    }
  }
  return result
}

// Disciplinas criadas pela pessoa (as salvas que não existem na árvore/código)
// vêm primeiro, na ordem em que foram salvas: a mais nova fica no topo.
function customDiscFirst(
  map: Record<string, string[]>,
  saved: Record<string, string[]> | null,
  base: Record<string, string[]>,
): Record<string, string[]> {
  if (!saved) return map
  const baseKeys = new Set(Object.keys(base).map(nameKey))
  const byKey = new Map(Object.keys(map).map(k => [nameKey(k), k]))
  const out: Record<string, string[]> = {}
  for (const k of Object.keys(saved)) {
    const real = byKey.get(nameKey(k))
    if (real && !baseKeys.has(nameKey(k)) && !(real in out)) out[real] = map[real]
  }
  for (const [k, v] of Object.entries(map)) if (!(k in out)) out[k] = v
  return out
}

export const useStore = create<AppState>()((...a) => ({
  ...createAuthSlice(...a),
  ...createSessionsSlice(...a),
  ...createRankCardsSlice(...a),
  ...createConceitosSlice(...a),
  ...createConfigSlice(...a),
  ...createPurgeSlice(...a),
  ...createResetsSlice(...a),
  ...createUiSlice(...a),
  ...createQuestoesSlice(...a),
  ...createQuestionDecksSlice(...a),

  loadAll: async () => {
    const [set, get] = a

    // Fix #2 — não recarrega se já foi carregado na sessão atual
    if (get().loaded) return

    set({ loading: true })

    try {
    // getUser pode pendurar se a rede/Supabase estiver inacessível — corta em 10s
    // para nunca deixar a tela de loading travada indefinidamente.
    const userRes = await Promise.race([
      supabase.auth.getUser(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('timeout ao buscar usuário (10s)')), 10_000)),
    ])
    const user = userRes.data.user
    if (!user) { set({ loading: false }); return }

    set({ userId: user.id, userEmail: user.email ?? null })

    const [sr, ssR, rankR, concR, cfgR, bancasR, discR, discSupaR, treeR, charR, purgeR, questR, resetsR, qdR, lvlR, fixR] = await Promise.all([
      supabase.from('sessions')
        .select('*')
        .eq('user_id', user.id)
        .order('ts', { ascending: false })
        .limit(500),
      fetchAllSessionStats(user.id),
      supabase.from('rank_cards').select('*').eq('user_id', user.id).limit(2000),
      supabase.from('conceitos').select('*').eq('user_id', user.id).order('ts', { ascending: false }),
      supabase.from('user_config').select('*').eq('user_id', user.id).single(),
      supabase.from('bancas').select('*').eq('user_id', user.id).single(),
      backendApi.get<{ data: Record<string, string[]> }>('/v1/disciplines').catch(() => null),
      supabase.from('disciplines').select('data').eq('user_id', user.id).single(),
      backendApi.get<{ data: TNode[] }>('/v1/skill-tree').catch(() => null),
      // Fix #1 — character carregado aqui uma vez, não a cada mount do PersonagemV2
      backendApi.get<{ data: CharacterData }>('/v1/character').catch(() => null),
      supabase.from('purge_records').select('*').eq('user_id', user.id),
      supabase.from('questoes').select('*').eq('user_id', user.id).order('ts', { ascending: false }).limit(2000),
      supabase.from('stats_resets').select('*').eq('user_id', user.id),
      supabase.from('question_decks').select('*').eq('user_id', user.id).limit(2000),
      supabase.from('mat_levels').select('data').eq('user_id', user.id).maybeSingle(),
      supabase.from('streak_fixes').select('date').eq('user_id', user.id),
    ])

    let cfgData    = cfgR.data
    let bancasData = bancasR.data
    // Supabase disciplines takes priority over backend (always up-to-date after saveDisc)
    let discData: Record<string, string[]> | null =
      (discSupaR.data as { data: Record<string, string[]> } | null)?.data
      ?? discR?.data
      ?? null
    const treeData = treeR?.data ?? []
    const charData = charR?.data ?? null

    if (!cfgData) {
      await backendApi.post('/v1/onboarding', {}).catch(e => {
        console.error('[onboarding] falhou:', e.message)
      })

      const [cfgRefetch, bancasRefetch, discRefetch, discSupaRefetch] = await Promise.all([
        supabase.from('user_config').select('*').eq('user_id', user.id).single(),
        supabase.from('bancas').select('*').eq('user_id', user.id).single(),
        backendApi.get<{ data: Record<string, string[]> }>('/v1/disciplines').catch(() => null),
        supabase.from('disciplines').select('data').eq('user_id', user.id).single(),
      ])
      cfgData    = cfgRefetch.data
      bancasData = bancasRefetch.data
      discData   = (discSupaRefetch.data as { data: Record<string, string[]> } | null)?.data
                   ?? discRefetch?.data
                   ?? null
    }

    const treeDisc = discFromTree(treeData)
    const hasTree  = Object.keys(treeDisc).length > 0

    // BACEN vive no código (src/lib/skillTreeBacen.ts) e é sempre mesclado, para
    // que suas matérias apareçam nos seletores mesmo com o backend offline.
    // SEFAZ DF (foco atual) idem, e entra primeiro.
    // SEEDF (Pedagogia) também, para quem estuda para a Secretaria de Educação.
    // Cofen (Arquivista), CONFEF (Agente Administrativo) e Apoio Administrativo idem.
    const codeDisc = mergeDisc(mergeDisc(mergeDisc(mergeDisc(mergeDisc(structuredClone(SEFAZ_DISC), BACEN_DISC), SEEDF_DISC), COFEN_DISC), CONFEF_DISC), APOIO_DISC)
    const baseDisc = hasTree ? mergeDisc(treeDisc, codeDisc) : codeDisc
    const extraDisc = hasTree
      ? (discData ?? DEFAULT_DISC)
      : (discData && Object.keys(discData).length > 0)
        ? canonicalizeDiscKeys(discData, DEFAULT_DISC)
        : DEFAULT_DISC

    // Uma grafia só por disciplina/matéria em todo o app (ignora maiúsculas)
    const discMap = customDiscFirst(mergeDisc(baseDisc, extraDisc), discData, baseDisc)
    const canon   = buildCanon(discMap, ssR.data ?? [])

    set({
      sessions:        canonRows((sr.data ?? []) as Session[], canon),
      hasMoreSessions: (sr.data?.length ?? 0) >= 500,
      sessionStats:    canonRows(ssR.data ?? [], canon),
      streakFixes:     ((fixR.data ?? []) as { date: string }[]).map(f => f.date),
      rankCards:       (rankR.data ?? []).map(c => ({ ...c, reviews: c.reviews ?? [] })),
      conceitos:       (concR.data ?? []).map(c => ({ ...c, reviews: c.reviews ?? [] })),
      config:       cfgData    ?? { ...DEFAULT_CONFIG, user_id: user.id },
      bancas:       bancasData?.data ?? DEFAULT_BANCAS,
      skillTree:    treeData,
      character:    charData,
      purgeRecords: purgeR.data ?? [],
      questoes:     canonRows((questR.data ?? []) as Questao[], canon),
      questionDecks: (qdR.data ?? []).map(d => ({ ...d, questions: d.questions ?? [] })),
      statsResets:  Object.fromEntries(
        ((resetsR.data ?? []) as StatsReset[]).map(r => [r.mat, {
          id: r.id, disc: r.disc, mat: r.mat, baseline_date: r.baseline_date,
        }]),
      ),
      matLevels:    mergeMatLevels(BACEN_MAT_LEVELS, (lvlR.data as { data: MatLevels } | null)?.data ?? {}),
      disc:         discMap,
      loading: false,
      loaded:  true,
    })

    // ── Sincronização com a extensão ─────────────────────────────────────────

    function ingestSession(raw: Session) {
      if (get().sessions.find(s => s.id === raw.id)) return
      const st = get()
      const session = canonRows([raw], buildCanon(st.disc, st.sessionStats))[0]
      const stat: SessionStat = {
        id: session.id, date: session.date, total: session.total,
        correct: session.correct, disc: session.disc, mat: session.mat, tema: session.tema,
      }
      set(s => ({ sessions: [session, ...s.sessions], sessionStats: [stat, ...s.sessionStats] }))
      const icon = session.correct > 0 ? '✅' : '❌'
      toast.success(`${icon} ${session.disc} › ${session.mat} — registrada via QConcursos`)
      backendApi.get<{ data: CharacterData }>('/v1/character')
        .then(r => { if (r?.data) set({ character: r.data }) })
        .catch(() => {})
    }

    // Estratégia 1: Supabase Realtime (instantâneo se habilitado no projeto)
    if (!realtimeChannel) {
      realtimeChannel = supabase
        .channel('extension-sync')
        .on('postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'sessions', filter: `user_id=eq.${user.id}` },
          payload => ingestSession(payload.new as Session)
        )
        .subscribe()
    }

    // Estratégia 2: visibilitychange — ao voltar para a aba busca o que chegou
    if (!visibilityListenerAttached) {
      visibilityListenerAttached = true
      document.addEventListener('visibilitychange', async () => {
        if (document.visibilityState !== 'visible') return
        const since = lastSyncTs
        lastSyncTs = Date.now()

        const newSessions = await supabase.from('sessions')
          .select('*')
          .eq('user_id', user.id)
          .eq('source', 'QConcursos')
          .gt('ts', since)
          .order('ts', { ascending: false })

        for (const s of newSessions.data ?? []) ingestSession(s as Session)
      })
    }
    } catch (e) {
      // Blindagem: qualquer erro inesperado no carregamento não pode deixar
      // a aplicação presa na tela de loading. Liberamos a UI e avisamos o usuário.
      const msg = e instanceof Error ? e.message : String(e)
      console.error('[loadAll] falhou:', msg)
      set({ loading: false, loaded: false })
      toast.error(`Erro ao carregar seus dados: ${msg}. Recarregue a página.`)
    }
  },
}))
