import { useMemo, useState } from 'react'
import { useStore } from '@/store'
import { FamilyTree } from './FamilyTree'
import { SKILL_FOREST_BACEN, BACEN_DISC } from '@/lib/skillTreeBacen'
import { SKILL_FOREST_SEFAZ, SEFAZ_DISC } from '@/lib/skillTreeSefaz'
import { SKILL_FOREST_SEEDF, SEEDF_DISC } from '@/lib/skillTreeSeedf'
import { SKILL_FOREST_COFEN, COFEN_DISC } from '@/lib/skillTreeCofen'
import { SKILL_FOREST_CONFEF, CONFEF_DISC } from '@/lib/skillTreeConfef'
import { SKILL_FOREST_APOIO, APOIO_DISC } from '@/lib/skillTreeApoio'
import { SKILL_FOREST } from '@/lib/skillTreeData'
import type { TNode } from './types'
import type { CharacterData, SessionStat } from '@/types'

function slug(s: string) {
  return s.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '')
}

function discToForest(disc: Record<string, string[]>): TNode[] {
  return Object.entries(disc).map(([discName, mats]) => ({
    id: `disc-${slug(discName)}`,
    label: discName,
    disc: discName,
    icon: '📚',
    children: mats.map(mat => ({
      id: `mat-${slug(discName)}-${slug(mat)}`,
      label: mat,
      disc: discName,
      mat,
    })),
  }))
}

// XP mínimo por nível — espelha o backend
const LEVEL_MIN: Record<number, number> = {
  1: 0, 2: 100, 3: 300, 4: 600, 5: 1000,
  6: 1500, 7: 2500, 8: 4000, 9: 6000, 10: 10000,
}

function levelPct(xp: number, level: number, xpNextLevel: number): number {
  const min = LEVEL_MIN[level] ?? 0
  const span = xpNextLevel - min
  if (span <= 0) return 100
  return Math.min(100, Math.round(((xp - min) / span) * 100))
}

// ── Character Panel ───────────────────────────────────────────────────────────

function CharacterPanel({ char }: { char: CharacterData }) {
  const pct = levelPct(char.xp, char.level, char.xp_next_level)
  const xpIn = char.xp - (LEVEL_MIN[char.level] ?? 0)
  const xpSpan = char.xp_next_level - (LEVEL_MIN[char.level] ?? 0)

  return (
    <div className="bg-surface border border-border rounded-card p-4 sm:p-6 flex flex-col sm:flex-row gap-4 sm:gap-6 items-center sm:items-start">
      <div className="relative shrink-0">
        <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-primary/30 to-accent/20 border border-primary/30 flex items-center justify-center text-5xl select-none">
          {char.level_emoji}
        </div>
        <div className="absolute -bottom-2 -right-2 text-[11px] font-black px-2 py-0.5 rounded-full bg-surface border border-border text-primary">
          Lv {char.level}
        </div>
      </div>

      <div className="flex-1 min-w-0 space-y-3 text-center sm:text-left">
        <div>
          <div className="text-xl font-black text-primary">{char.level_title}</div>
          <div className="text-sm text-muted mt-0.5">
            {xpIn} / {xpSpan} XP para o próximo nível
          </div>
        </div>

        <div className="bg-surface3 rounded-full h-2 overflow-hidden">
          <div
            className="h-full rounded-full bg-primary transition-all duration-700"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {[
            { label: 'Questões', value: char.stats.total_questions.toLocaleString('pt-BR') },
            { label: 'Acertos',  value: `${char.stats.accuracy.toFixed(0)}%` },
            { label: 'Streak',   value: `${char.stats.streak}d 🔥` },
            { label: 'Recorde',  value: `${char.stats.best_streak}d ⭐` },
          ].map(s => (
            <div key={s.label} className="bg-surface2 rounded-card p-2.5 text-center">
              <div className="text-[11px] text-muted uppercase tracking-wider">{s.label}</div>
              <div className="text-base font-bold text-text mt-0.5">{s.value}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Conquistas ────────────────────────────────────────────────────────────────

function Achievements({ achievements }: { achievements: CharacterData['achievements'] }) {
  const earned = achievements.filter(a => a.unlocked)
  const locked = achievements.filter(a => !a.unlocked)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-sm font-bold text-text">Conquistas</div>
        <div className="text-[12px] text-muted">
          <span className="text-warning font-bold">{earned.length}</span>/{achievements.length} obtidas
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {[...earned, ...locked].map(a => (
          <div
            key={a.id}
            className={`rounded-card border p-3 flex items-start gap-2.5 transition-all ${
              a.unlocked
                ? 'bg-warning/10 border-warning/30'
                : 'bg-surface2 border-border opacity-40'
            }`}
          >
            <div className="min-w-0">
              <div className={`text-[12px] font-bold leading-tight ${a.unlocked ? 'text-warning' : 'text-muted'}`}>
                {a.label}
              </div>
              <div className="text-[10px] text-dim leading-tight mt-0.5">{a.description}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Concursos ─────────────────────────────────────────────────────────────────

type Concurso = 'sefaz' | 'seedf' | 'apoio' | 'cofen' | 'confef' | 'sedes' | 'bacen'

const CONCURSOS: { id: Concurso; label: string }[] = [
  { id: 'sefaz', label: '🧾 SEFAZ DF' },
  { id: 'seedf', label: '🍎 SEEDF' },
  { id: 'apoio', label: '📋 Apoio Adm.' },
  { id: 'cofen', label: '🗄️ Cofen' },
  { id: 'confef', label: '🏋️ CONFEF' },
  { id: 'bacen', label: '🏦 BACEN' },
  { id: 'sedes', label: '🏛️ SEDES' },
]

// v2: SEFAZ DF virou o padrão (Temporada 3); ignora a escolha antiga salva.
const LS_KEY = 'studybi:personagem:concurso:v2'

// O `disc` é um catálogo único e já traz as duas árvores mescladas, então a aba
// SEDES precisa descontar o que pertence ao BACEN para não duplicar matérias.
// SEFAZ reaproveita o Português da SEDES: só descontamos o que não é da SEDES.
const keysOf = (disc: Record<string, string[]>) =>
  Object.entries(disc).flatMap(([d, mats]) => mats.map(m => `${d}::${m}`))
const SEDES_KEYS = new Set<string>()
{
  const walk = (n: TNode) => { if (n.disc && n.mat) SEDES_KEYS.add(`${n.disc}::${n.mat}`); n.children?.forEach(walk) }
  SKILL_FOREST.forEach(walk)
}
const BACEN_KEYS = new Set([
  ...keysOf(BACEN_DISC),
  ...keysOf(SEFAZ_DISC).filter(k => !SEDES_KEYS.has(k)),
  ...keysOf(SEEDF_DISC).filter(k => !SEDES_KEYS.has(k)),
  ...keysOf(COFEN_DISC).filter(k => !SEDES_KEYS.has(k)),
  ...keysOf(CONFEF_DISC).filter(k => !SEDES_KEYS.has(k)),
  ...keysOf(APOIO_DISC).filter(k => !SEDES_KEYS.has(k)),
])

function withoutBacen(disc: Record<string, string[]>): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const [d, mats] of Object.entries(disc)) {
    const kept = mats.filter(m => !BACEN_KEYS.has(`${d}::${m}`))
    if (kept.length > 0) out[d] = kept
  }
  return out
}

function loadConcurso(): Concurso {
  const saved = localStorage.getItem(LS_KEY)
  return saved === 'bacen' || saved === 'sedes' || saved === 'sefaz' || saved === 'seedf' || saved === 'cofen' || saved === 'confef' || saved === 'apoio' ? saved : 'sefaz'
}

// Sessões registradas com uma disciplina que não existe na árvore (ex.: o nome do
// grupo "Economia e Finanças Públicas", ou "Português") são encaixadas pela
// matéria: se a matéria existe em uma única disciplina da árvore, conta lá.
const normKey = (s: string) => (s ?? '').toLowerCase().trim().normalize('NFD').replace(/[̀-ͯ]/g, '')

function remapSessions(roots: TNode[], sessions: SessionStat[]): SessionStat[] {
  const discs = new Set<string>()
  const matToDiscs = new Map<string, Set<string>>()
  const walk = (n: TNode) => {
    if (n.disc) discs.add(normKey(n.disc))
    if (n.disc && n.mat) {
      const k = normKey(n.mat)
      if (!matToDiscs.has(k)) matToDiscs.set(k, new Set())
      matToDiscs.get(k)!.add(n.disc)
    }
    n.children?.forEach(walk)
  }
  roots.forEach(walk)
  return sessions.map(s => {
    if (discs.has(normKey(s.disc))) return s
    const targets = matToDiscs.get(normKey(s.mat))
    return targets && targets.size === 1 ? { ...s, disc: [...targets][0] } : s
  })
}

// ── Skill Tree V2 ─────────────────────────────────────────────────────────────

function SkillTreeV2({
  roots, sessions: rawSessions, concurso, onConcurso,
}: {
  roots: TNode[]
  sessions: SessionStat[]
  concurso: Concurso
  onConcurso: (c: Concurso) => void
}) {
  const sessions = useMemo(() => remapSessions(roots, rawSessions), [roots, rawSessions])
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="text-sm font-bold text-text">Árvore de Habilidades</div>
        <div className="flex flex-wrap gap-2">
          {CONCURSOS.map(c => (
            <button
              key={c.id}
              onClick={() => onConcurso(c.id)}
              className={`px-4 py-2 rounded-sm text-[13px] font-semibold transition-all ${
                concurso === c.id
                  ? 'bg-gradient-to-r from-primary2 to-primary text-white'
                  : 'text-muted hover:bg-surface2 hover:text-text'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {roots.length === 0 ? (
        <p className="text-[12px] text-muted">
          Nenhuma disciplina configurada para este concurso.
        </p>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {roots.map(root => (
            <FamilyTree key={root.id} root={root} sessions={sessions} />
          ))}
        </div>
      )}
    </div>
  )
}

// ── Main ──────────────────────────────────────────────────────────────────────

export function PersonagemV2() {
  const char             = useStore(s => s.character)
  const disc             = useStore(s => s.disc)
  const sessions         = useStore(s => s.sessionStats)
  const loading          = useStore(s => s.loading)
  const refreshCharacter = useStore(s => s.refreshCharacter)
  const [retrying, setRetrying] = useState(false)
  const [concurso, setConcurso] = useState<Concurso>(loadConcurso)

  const roots = useMemo(
    () => (concurso === 'sefaz' ? SKILL_FOREST_SEFAZ
         : concurso === 'seedf' ? SKILL_FOREST_SEEDF
         : concurso === 'cofen' ? SKILL_FOREST_COFEN
         : concurso === 'confef' ? SKILL_FOREST_CONFEF
         : concurso === 'apoio' ? SKILL_FOREST_APOIO
         : concurso === 'bacen' ? SKILL_FOREST_BACEN
         : discToForest(withoutBacen(disc))),
    [concurso, disc],
  )

  function handleConcurso(c: Concurso) {
    setConcurso(c)
    localStorage.setItem(LS_KEY, c)
  }

  async function handleRetry() {
    setRetrying(true)
    await refreshCharacter()
    setRetrying(false)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-muted text-sm gap-2">
        <span className="animate-spin">⏳</span> Carregando personagem...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {char ? (
        <>
          <CharacterPanel char={char} />
          <Achievements achievements={char.achievements} />
        </>
      ) : (
        <div className="bg-surface border border-border rounded-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xl">🔌</span>
            <div>
              <div className="text-[13px] font-bold text-text">Backend offline</div>
              <div className="text-[11px] text-muted">
                Não foi possível conectar em{' '}
                <span className="font-mono text-warning">localhost:8080</span>.
                Suba o servidor Go para ver XP e conquistas.
              </div>
            </div>
          </div>
          <button
            onClick={handleRetry}
            disabled={retrying}
            className="self-start sm:self-auto shrink-0 px-3 py-1.5 border border-border rounded-sm text-xs text-muted hover:text-text hover:border-primary/40 transition-all disabled:opacity-50"
          >
            {retrying ? '⏳ Buscando...' : '↻ Tentar novamente'}
          </button>
        </div>
      )}

      <SkillTreeV2
        roots={roots}
        sessions={sessions}
        concurso={concurso}
        onConcurso={handleConcurso}
      />
    </div>
  )
}
