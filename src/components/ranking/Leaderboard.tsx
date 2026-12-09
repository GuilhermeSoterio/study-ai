import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/store'
import { RANKS } from '@/hooks/useRank'
import { CURRENT_SEASON } from '@/lib/seasons'
import { currentStreakFrom } from '@/lib/utils'
import { getDiscIcon } from '@/lib/discIcon'

interface RankingEntry {
  user_id:         string
  display_name:    string
  avatar_url:      string | null
  total_questions: number
  total_correct:   number
  sessions_count:  number
  big_goal:        number
}

export function rankFromTotal(total: number, bigGoal: number) {
  const pct = bigGoal > 0 ? Math.min(100, Math.round((total / bigGoal) * 100)) : 0
  let r = RANKS[0]
  for (let i = RANKS.length - 1; i >= 0; i--) {
    if (pct >= RANKS[i].min) { r = RANKS[i]; break }
  }
  return { ...r, pct }
}

interface ExtrasRow {
  user_id:       string
  study_days:    string[] | null
  top_disc:      string | null
  top_mat:       string | null
  top_mat_total: number | null
}
type TopMat = { disc: string; mat: string; total: number }

const toTopMap = (rows: ExtrasRow[]) => new Map<string, TopMat>(
  rows.filter(r => r.top_mat).map(r => [r.user_id, { disc: r.top_disc ?? '', mat: r.top_mat!, total: Number(r.top_mat_total ?? 0) }]),
)

// Chama animada: tamanho/brilho crescem com a sequência
function StreakFlame({ streak }: { streak: number }) {
  if (streak <= 0) return null
  const tier = streak >= 14 ? 3 : streak >= 7 ? 2 : streak >= 3 ? 1 : 0
  return (
    <span className={`streak-flame streak-flame-${tier}`} aria-hidden="true">
      <span className="streak-flame-glow" />
      <span className="streak-flame-emoji">🔥</span>
      {tier >= 2 && <><span className="streak-ember streak-ember-a" /><span className="streak-ember streak-ember-b" /></>}
    </span>
  )
}

const POS_ICON  = ['🥇', '🥈', '🥉']
const POS_COLOR = ['#d4a017', '#b0b5bc', '#c8832a']

type Mode = 'season' | 'geral'
const SEASON_START = CURRENT_SEASON.start   // 'YYYY-MM-DD' ou null
const SEASON_START_BR = SEASON_START ? SEASON_START.split('-').reverse().slice(0, 2).join('/') : ''

export function Leaderboard() {
  const userId    = useStore(s => s.userId)
  const userEmail = useStore(s => s.userEmail)
  const navigate  = useNavigate()

  const [mode,        setMode]        = useState<Mode>(SEASON_START ? 'season' : 'geral')
  const [geral,       setGeral]       = useState<RankingEntry[]>([])
  const [season,      setSeason]      = useState<RankingEntry[]>([])
  const [studyDays,   setStudyDays]   = useState<Map<string, string[]> | null>(null)
  const [topGeral,    setTopGeral]    = useState<Map<string, TopMat>>(new Map())
  const [topSeason,   setTopSeason]   = useState<Map<string, TopMat>>(new Map())
  const [loading,     setLoading]     = useState(true)
  const [error,       setError]       = useState<string | null>(null)
  const [editingName, setEditingName] = useState(false)
  const [nameValue,   setNameValue]   = useState('')
  const [saving,      setSaving]      = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  async function loadRanking() {
    setLoading(true)
    setError(null)
    const [g, t, xg, xs] = await Promise.all([
      supabase.rpc('get_ranking'),
      SEASON_START ? supabase.rpc('get_ranking_since', { p_since: SEASON_START }) : Promise.resolve({ data: [], error: null }),
      supabase.rpc('get_ranking_extras', { p_since: null }),
      SEASON_START ? supabase.rpc('get_ranking_extras', { p_since: SEASON_START }) : Promise.resolve({ data: [], error: null }),
    ])
    // Sem a função ainda (SQL não aplicado): o ranking funciona, só sem sequência/dias/selo
    const rowsG = (xg.error ? [] : (xg.data ?? [])) as ExtrasRow[]
    setStudyDays(xg.error ? null : new Map(rowsG.map(r => [r.user_id, r.study_days ?? []])))
    setTopGeral(toTopMap(rowsG))
    setTopSeason(toTopMap((xs.error ? [] : (xs.data ?? [])) as ExtrasRow[]))
    if (g.error) {
      setError('Função get_ranking não encontrada. Execute o SQL de migração no Supabase.')
    } else {
      setGeral((g.data as RankingEntry[]) ?? [])
      if (t.error) setError('Função get_ranking_since não encontrada. Execute o SQL de migração no Supabase.')
      else setSeason((t.data as RankingEntry[]) ?? [])
    }
    setLoading(false)
  }

  async function ensureProfile() {
    if (!userId) return

    const { data: existing } = await supabase
      .from('user_profiles')
      .select('display_name')
      .eq('user_id', userId)
      .maybeSingle()

    if (existing?.display_name) return // já tem nome definido, não sobrescreve

    // Busca email direto do auth (mais confiável que o store)
    const { data: { user } } = await supabase.auth.getUser()
    const defaultName = (user?.email ?? userEmail ?? '').split('@')[0]
    if (!defaultName) return

    await supabase
      .from('user_profiles')
      .upsert(
        { user_id: userId, display_name: defaultName, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' },
      )
  }

  useEffect(() => {
    ensureProfile().then(loadRanking)
  }, [userId])

  useEffect(() => {
    if (editingName) inputRef.current?.focus()
  }, [editingName])

  async function saveName() {
    if (!userId || !nameValue.trim()) return
    setSaving(true)
    await supabase
      .from('user_profiles')
      .upsert({ user_id: userId, display_name: nameValue.trim(), updated_at: new Date().toISOString() },
              { onConflict: 'user_id' })
    setSaving(false)
    setEditingName(false)
    loadRanking()
  }

  // Constância de cada usuário: sequência atual (histórico completo) e dias estudados no módulo
  const consistency = (uid: string) => {
    const all  = studyDays?.get(uid) ?? []
    const days = mode === 'season' && SEASON_START ? all.filter(d => d >= SEASON_START) : all
    return { streak: currentStreakFrom(new Set(all)), days: days.length }
  }
  // Ordem: questões → dias estudados → sequência (sem taxa de acerto, que é fácil de inflar)
  const entries = [...(mode === 'season' ? season : geral)].sort((a, b) => {
    if (b.total_questions !== a.total_questions) return b.total_questions - a.total_questions
    const ca = consistency(a.user_id), cb = consistency(b.user_id)
    return cb.days - ca.days || cb.streak - ca.streak
  })
  // Patente sempre pelo total geral (a meta é de longo prazo)
  const geralTotal = new Map(geral.map(e => [e.user_id, e.total_questions]))

  return (
    <div className="max-w-2xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[22px] font-black text-text tracking-tight">Ranking</div>
          <div className="text-[12px] text-muted mt-0.5">
            {mode === 'season'
              ? `${CURRENT_SEASON.label} · conta só as questões desde ${SEASON_START_BR}`
              : 'Competição geral entre todos os usuários'}
          </div>
        </div>
        <button
          onClick={loadRanking}
          disabled={loading}
          className="text-[11px] text-muted hover:text-text border border-border rounded-sm px-3 py-1.5 transition-colors disabled:opacity-40"
        >
          {loading ? 'Atualizando…' : 'Atualizar'}
        </button>
      </div>

      {/* Módulo: temporada atual x geral */}
      {SEASON_START && (
        <div className="flex gap-1 bg-surface border border-border rounded-sm p-1 w-fit">
          {([['season', `🔥 ${CURRENT_SEASON.label}`], ['geral', '🏆 Geral']] as const).map(([m, label]) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`text-[12px] font-bold px-3 py-1.5 rounded-sm transition-colors ${
                mode === m ? 'bg-surface2 text-text' : 'text-muted hover:text-text'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Estado de erro (migração não aplicada) */}
      {error && (
        <div className="bg-danger/10 border border-danger/30 rounded-sm p-4 text-[12px] text-danger leading-relaxed">
          <div className="font-bold mb-1">Configuração necessária</div>
          {error}
        </div>
      )}

      {/* Loading */}
      {loading && !error && (
        <div className="text-center py-16 text-muted text-[12px]">Carregando ranking…</div>
      )}

      {/* Lista vazia */}
      {!loading && !error && entries.length === 0 && (
        <div className="text-center py-16 text-muted text-[12px]">
          Nenhum usuário com sessões registradas ainda.
        </div>
      )}

      {/* Ranking */}
      {!loading && !error && entries.length > 0 && (
        <div className="space-y-2">
          {entries.map((entry, i) => {
            const isMe    = entry.user_id === userId
            const rank    = rankFromTotal(geralTotal.get(entry.user_id) ?? entry.total_questions, entry.big_goal)
            const posColor = i < 3 ? POS_COLOR[i] : 'rgb(var(--color-dim))'
            const posLabel = i < 3 ? POS_ICON[i]  : `#${i + 1}`

            return (
              <div
                key={entry.user_id}
                onClick={() => { if (!editingName) navigate(`/perfil/${entry.user_id}`) }}
                title="Ver perfil"
                className="bg-surface border rounded-sm p-4 flex items-center gap-4 transition-all cursor-pointer hover:bg-surface2"
                style={{
                  borderColor: isMe ? '#4a7c59' : 'rgb(var(--color-border))',
                  boxShadow:   isMe ? '0 0 0 1px rgba(74,124,89,0.25)' : undefined,
                }}
              >
                {/* Posição */}
                <div
                  className="w-8 text-center font-black shrink-0 select-none"
                  style={{ fontSize: i < 3 ? 22 : 14, color: posColor }}
                >
                  {posLabel}
                </div>

                {/* Foto de perfil / avatar da patente */}
                <div className="relative w-10 h-10 rounded-full shrink-0 overflow-hidden flex items-center justify-center text-[22px] select-none"
                  style={{
                    background: 'rgba(255,255,255,0.05)',
                    border: `2px solid ${isMe ? '#4a7c59' : posColor}`,
                  }}
                >
                  {rank.avatar}
                  {entry.avatar_url && (
                    <img src={entry.avatar_url} alt={entry.display_name} className="absolute inset-0 w-full h-full object-cover" />
                  )}
                </div>

                {/* Nome + patente */}
                <div className="flex-1 min-w-0">
                  {isMe && editingName ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      <input
                        ref={inputRef}
                        value={nameValue}
                        onChange={e => setNameValue(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter')  saveName()
                          if (e.key === 'Escape') setEditingName(false)
                        }}
                        maxLength={30}
                        className="bg-surface2 border border-primary rounded-sm px-2 py-1 text-[12px] text-text outline-none w-36"
                        placeholder="Seu nome"
                      />
                      <button
                        onClick={saveName}
                        disabled={saving}
                        className="text-[11px] text-primary font-bold disabled:opacity-40"
                      >
                        {saving ? '…' : 'Salvar'}
                      </button>
                      <button
                        onClick={() => setEditingName(false)}
                        className="text-[11px] text-muted hover:text-text"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="font-bold text-[13px] truncate"
                        style={{ color: isMe ? '#4a7c59' : 'rgb(var(--color-text))' }}
                      >
                        {entry.display_name}
                        {isMe && <span className="font-normal text-muted text-[11px] ml-1">(você)</span>}
                      </span>
                      {isMe && (
                        <button
                          onClick={e => { e.stopPropagation(); setNameValue(entry.display_name); setEditingName(true) }}
                          className="text-[10px] text-dim hover:text-muted shrink-0 border border-border rounded px-1.5 py-0.5"
                        >
                          renomear
                        </button>
                      )}
                    </div>
                  )}
                  <div className="text-[11px] mt-0.5 font-bold" style={{ color: rank.color }}>
                    {rank.insig} {rank.name}
                    <span className="font-normal text-muted ml-1.5">{rank.pct}% da meta</span>
                  </div>
                  {(() => {
                    const top = (mode === 'season' ? topSeason : topGeral).get(entry.user_id)
                    if (!top) return null
                    return (
                      <div
                        className="inline-flex items-center gap-1.5 mt-1.5 max-w-full rounded-full pl-1 pr-2.5 py-0.5 text-[11px] font-bold"
                        style={{ background: 'rgba(212,160,23,0.10)', border: '1px solid rgba(212,160,23,0.35)', color: '#b8860b' }}
                        title={`Matéria com mais questões${mode === 'season' ? ' na temporada' : ''}: ${top.mat} (${top.disc}) · ${top.total} questões`}
                      >
                        <span className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] shrink-0"
                          style={{ background: 'rgba(212,160,23,0.18)' }}>
                          {getDiscIcon(top.disc)}
                        </span>
                        <span className="truncate">{top.mat}</span>
                        <span className="font-semibold opacity-70 shrink-0 tabular-nums">· {top.total}q</span>
                      </div>
                    )
                  })()}
                </div>

                {/* Stats: volume + constância (sem taxa de acerto) */}
                <div className="flex gap-4 sm:gap-5 shrink-0 text-right">
                  <div>
                    <div className="text-[20px] font-black text-text tabular-nums leading-none">
                      {entry.total_questions.toLocaleString('pt-BR')}
                    </div>
                    <div className="text-[9px] text-muted uppercase tracking-wider mt-0.5">{mode === 'season' ? 'na temporada' : 'questões'}</div>
                  </div>
                  {studyDays && (() => {
                    const c = consistency(entry.user_id)
                    return (
                      <div title={`${c.streak} dia(s) seguido(s) · ${c.days} dia(s) estudado(s)${mode === 'season' ? ' na temporada' : ''}`}>
                        <div
                          className="text-[20px] font-black tabular-nums leading-none inline-flex items-center justify-end gap-1"
                          style={{ color: c.streak > 0 ? '#e8833a' : 'rgb(var(--color-dim))' }}
                        >
                          <StreakFlame streak={c.streak} />{c.streak}
                        </div>
                        <div className="text-[9px] text-muted uppercase tracking-wider mt-0.5">
                          {c.streak === 1 ? 'dia seguido' : 'dias seguidos'}
                        </div>
                        <div className="text-[10px] text-dim tabular-nums mt-0.5">
                          {c.days} {c.days === 1 ? 'dia' : 'dias'} {mode === 'season' ? 'na temp.' : 'no total'}
                        </div>
                      </div>
                    )
                  })()}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Nota de rodapé */}
      {!loading && !error && entries.length > 0 && (
        <div className="text-[10px] text-dim text-center">
          {mode === 'season' ? `Ordenado pelas questões desde ${SEASON_START_BR}` : 'Ordenado por total de questões'} · Patente calculada com base na meta individual de cada usuário
        </div>
      )}

    </div>
  )
}
