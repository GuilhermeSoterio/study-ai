import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/store'
import { RANKS } from '@/hooks/useRank'
import { CURRENT_SEASON } from '@/lib/seasons'
import { currentStreakFrom } from '@/lib/utils'
import { getDiscIcon } from '@/lib/discIcon'
import { evaluateAchievements, streaksFromDates, ACHIEVEMENT_TOTAL } from '@/hooks/useAchievements'
import { computeWeeklyTitles, weekBounds, weekEnd, type TitleWinner, type TitleDef, type WeeklyRow } from '@/lib/weeklyTitles'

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
  user_id:    string
  study_days: string[] | null
}

interface AchRow {
  user_id:       string
  total_q:       number
  total_correct: number
  sessions:      number
  uniq_mats:     number
  uniq_discs:    number
  best_day_q:    number
  elite_days:    number
  study_days:    string[] | null
}

// Conquistas desbloqueadas por usuário, com as mesmas regras da galeria do dashboard
function countAchievements(rows: AchRow[]): Map<string, number> {
  return new Map(rows.map(r => {
    const totalQ = Number(r.total_q), correct = Number(r.total_correct)
    const { current, best } = streaksFromDates(r.study_days ?? [])
    const n = evaluateAchievements({
      totalQ,
      totalCorrect:  correct,
      totalSessions: Number(r.sessions),
      overallTaxa:   totalQ > 0 ? Math.round((correct / totalQ) * 100) : 0,
      currentStreak: current,
      bestStreak:    best,
      uniqueMats:    Number(r.uniq_mats),
      uniqueDiscs:   Number(r.uniq_discs),
      bestDayQ:      Number(r.best_day_q ?? 0),
      eliteDays:     Number(r.elite_days ?? 0),
    }).filter(a => a.unlocked).length
    return [r.user_id, n]
  }))
}

interface DiscRow {
  user_id:   string
  disc:      string
  questions: number
  days:      number
  conceitos: number
}

type DiscStat = { questions: number; days: number; conceitos: number }

interface DiscIndex {
  byUser: Map<string, Map<string, DiscStat>>   // usuário → disciplina (chave) → números
  label:  Map<string, string>                  // chave → nome exibido
  order:  string[]                             // disciplinas por volume total
}

// "Português", "portugues " e "PORTUGUÊS" viram a mesma disciplina
const discKey = (d: string) => d.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

function buildDiscIndex(rows: DiscRow[]): DiscIndex {
  const byUser = new Map<string, Map<string, DiscStat>>()
  const labelVotes = new Map<string, Map<string, number>>()
  const volume = new Map<string, number>()
  for (const r of rows) {
    const k = discKey(r.disc)
    if (!k) continue
    const q = Number(r.questions), d = Number(r.days), c = Number(r.conceitos)
    const um = byUser.get(r.user_id) ?? new Map<string, DiscStat>()
    const cur = um.get(k) ?? { questions: 0, days: 0, conceitos: 0 }
    um.set(k, { questions: cur.questions + q, days: Math.max(cur.days, d), conceitos: cur.conceitos + c })
    byUser.set(r.user_id, um)
    const votes = labelVotes.get(k) ?? new Map<string, number>()
    votes.set(r.disc.trim(), (votes.get(r.disc.trim()) ?? 0) + q + c + 1)
    labelVotes.set(k, votes)
    volume.set(k, (volume.get(k) ?? 0) + q * 10 + c)
  }
  const label = new Map([...labelVotes].map(([k, v]) => [k, [...v].sort((a, b) => b[1] - a[1])[0][0]]))
  const order = [...volume].sort((a, b) => b[1] - a[1]).map(([k]) => k)
  return { byUser, label, order }
}

const EMPTY_INDEX: DiscIndex = { byUser: new Map(), label: new Map(), order: [] }

// ── Selos de maturidade por disciplina ────────────────────────────────────────
// Carimbo (hanko) por disciplina em que a pessoa já acumulou volume. Conta só a
// temporada atual (nas duas abas): a maturidade recomeça a cada concurso.
// Novos níveis = novo item em MATURITY_TIERS (do menor para o maior).
const MATURITY_TIERS = [
  { min: 30, label: 'Maturidade', color: '#c8202f' },
] as const

type Seal = { key: string; label: string; questions: number; tier: (typeof MATURITY_TIERS)[number] }

function maturitySeals(idx: DiscIndex, uid: string): Seal[] {
  const out: Seal[] = []
  idx.byUser.get(uid)?.forEach((s, key) => {
    let tier: Seal['tier'] | null = null
    for (const t of MATURITY_TIERS) if (s.questions >= t.min) tier = t
    if (tier) out.push({ key, label: idx.label.get(key) ?? key, questions: s.questions, tier })
  })
  return out.sort((a, b) => b.questions - a.questions)
}

const MAX_SEALS = 4

function MaturitySeals({ seals, highlight }: { seals: Seal[]; highlight: string | null }) {
  if (seals.length === 0) return null
  const shown = seals.slice(0, MAX_SEALS)
  const rest  = seals.length - shown.length
  return (
    <span
      className="inline-flex items-center gap-1 shrink-0"
      title={`Selos de maturidade (${MATURITY_TIERS[0].min}+ questões na disciplina nesta temporada):\n${seals.map(s => `${getDiscIcon(s.label)} ${s.label} · ${s.questions} questões`).join('\n')}`}
    >
      {shown.map(s => (
        <span
          key={s.key}
          className="w-[18px] h-[18px] rounded-[5px] flex items-center justify-center text-[10px] leading-none select-none"
          style={{
            border: `1.5px solid ${s.tier.color}`,
            background: `${s.tier.color}14`,
            transform: 'rotate(-6deg)',
            opacity: highlight && highlight !== s.key ? 0.45 : 1,
            boxShadow: highlight === s.key ? `0 0 6px ${s.tier.color}aa` : undefined,
          }}
          aria-label={`${s.tier.label} em ${s.label}`}
        >
          {getDiscIcon(s.label)}
        </span>
      ))}
      {rest > 0 && <span className="text-[10px] font-bold text-dim tabular-nums">+{rest}</span>}
    </span>
  )
}

// Chama animada em SVG (3 camadas tremulando em ritmos diferentes);
// tamanho, brilho e faíscas crescem com a sequência.
function StreakFlame({ streak }: { streak: number }) {
  const uid = useId().replace(/:/g, '')
  if (streak <= 0) return null
  const tier = streak >= 14 ? 3 : streak >= 7 ? 2 : streak >= 3 ? 1 : 0
  return (
    <span className={`streak-flame streak-flame-${tier}`} aria-hidden="true">
      <span className="streak-flame-glow" />
      <svg className="flame-svg" viewBox="0 0 24 32">
        <defs>
          <linearGradient id={`fo${uid}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%"   stopColor="#d62800" />
            <stop offset="55%"  stopColor="#ff5a1f" />
            <stop offset="100%" stopColor="#ff9a3c" />
          </linearGradient>
          <linearGradient id={`fm${uid}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%"   stopColor="#ff7a00" />
            <stop offset="100%" stopColor="#ffc23d" />
          </linearGradient>
          <radialGradient id={`fi${uid}`} cx="50%" cy="75%" r="60%">
            <stop offset="0%"   stopColor="#fffbe6" />
            <stop offset="60%"  stopColor="#ffe36b" />
            <stop offset="100%" stopColor="#ffb21f" />
          </radialGradient>
        </defs>
        <path className="flame-outer" fill={`url(#fo${uid})`}
          d="M12 1C14 7 20 10 20 19C20 26 16.4 31 12 31C7.6 31 4 26 4 19C4 14 7 11 8 7C9 10 10 11 11 11C11 7 11 4 12 1Z" />
        <path className="flame-mid" fill={`url(#fm${uid})`}
          d="M12 9C13.5 13 17 15 17 21C17 26 14.8 29 12 29C9.2 29 7 26 7 21C7 18 9 16 9.5 14C10.5 16 11.2 16.5 12 16.5C12 14 11.6 11.5 12 9Z" />
        <path className="flame-inner" fill={`url(#fi${uid})`}
          d="M12 17C13 19.5 15 21 15 24C15 27 13.6 28.5 12 28.5C10.4 28.5 9 27 9 24C9 22 10.5 20.5 12 17Z" />
      </svg>
      {tier >= 2 && <><span className="streak-ember streak-ember-a" /><span className="streak-ember streak-ember-b" /></>}
      {tier >= 3 && <span className="streak-ember streak-ember-c" />}
    </span>
  )
}

// ── Bloco em chamas (sequência longa) ─────────────────────────────────────────
// Quem está há ON_FIRE_MIN+ dias seguidos estudando ganha o bloco pegando fogo.
const ON_FIRE_MIN = 5

// Línguas de fogo ao longo da base do bloco: posição (%), largura, altura, atraso
const FIRE_TONGUES = [
  [2, 9, 62, 0.0], [9, 12, 88, 0.35], [18, 8, 55, 0.7], [25, 13, 96, 0.15], [35, 9, 66, 0.55],
  [43, 12, 82, 0.25], [52, 8, 58, 0.8], [59, 13, 92, 0.05], [69, 9, 64, 0.45], [77, 12, 86, 0.3],
  [86, 9, 60, 0.65], [92, 11, 80, 0.1],
] as const

function RowFire() {
  const uid = useId().replace(/:/g, '')
  return (
    <div className="row-fire -z-10" aria-hidden="true">
      <div className="row-fire-glow" />
      <svg className="row-fire-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
        <defs>
          <linearGradient id={`rf${uid}`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%"   stopColor="#ff3d00" stopOpacity="0.85" />
            <stop offset="45%"  stopColor="#ff8a1f" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#ffd25a" stopOpacity="0" />
          </linearGradient>
        </defs>
        {FIRE_TONGUES.map(([x, w, h, d], i) => (
          <path
            key={i}
            className="row-fire-tongue"
            style={{ animationDelay: `${d}s`, animationDuration: `${0.9 + (i % 4) * 0.18}s` }}
            fill={`url(#rf${uid})`}
            d={`M${x} 100 C${x} ${100 - h * 0.45} ${x + w * 0.2} ${100 - h * 0.7} ${x + w / 2} ${100 - h} C${x + w * 0.8} ${100 - h * 0.7} ${x + w} ${100 - h * 0.45} ${x + w} 100 Z`}
          />
        ))}
      </svg>
      {[8, 22, 37, 51, 66, 80, 93].map((left, i) => (
        <span key={i} className="row-fire-ember" style={{ left: `${left}%`, animationDelay: `${(i * 0.37) % 2}s` }} />
      ))}
    </div>
  )
}

// ── Títulos da semana ─────────────────────────────────────────────────────────

const fmtDM = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`

// Estrelas de patente: uma por título que a pessoa lidera nesta semana.
const STAR_PATH = 'M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z'
export function TitleStars({ titles, size = 13, center = false }: { titles: TitleDef[]; size?: number; center?: boolean }) {
  if (titles.length === 0) return null
  return (
    <span
      className={`inline-flex flex-wrap items-center gap-[1px] ${center ? 'justify-center' : ''}`}
      title={`${titles.length} ${titles.length === 1 ? 'título' : 'títulos'} nesta semana:\n${titles.map(t => `${t.icon} ${t.label}`).join('\n')}`}
    >
      {titles.map(t => (
        <svg key={t.id} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="title-star shrink-0">
          <path d={STAR_PATH} fill="#e3b021" stroke="#8a6508" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      ))}
    </span>
  )
}

function WeeklyTitlesCard({ last, current, people, myId, onOpen }: {
  last:    { monday: string; winners: TitleWinner[] }
  current: { monday: string; winners: TitleWinner[] }
  people:  Map<string, { name: string; avatar: string | null }>
  myId:    string | null
  onOpen:  (uid: string) => void
}) {
  const [tab, setTab] = useState<'last' | 'current'>('current')
  const data = tab === 'last' ? last : current
  const anyWinner = data.winners.some(w => w.userIds.length > 0)

  return (
    <div className="bg-surface border border-border rounded-sm p-4 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <div className="text-[13px] font-black text-text">🏅 Títulos da semana</div>
          <div className="text-[11px] text-muted">
            {tab === 'last'
              ? `Conquistados de ${fmtDM(data.monday)} a ${fmtDM(weekEnd(data.monday))}`
              : `Em disputa desde ${fmtDM(data.monday)} · entregues no domingo à noite`}
          </div>
        </div>
        <div className="flex gap-1 bg-surface2 border border-border rounded-sm p-0.5">
          {([['current', 'Esta semana'], ['last', 'Semana passada']] as const).map(([k, l]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`text-[11px] font-bold px-2.5 py-1 rounded-sm transition-colors ${tab === k ? 'bg-surface text-text shadow-sm' : 'text-muted hover:text-text'}`}
            >
              {l}{k === 'current' && <span className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-success align-middle animate-pulse" />}
            </button>
          ))}
        </div>
      </div>

      {/* Tabela: colunas = quem tem título (mais títulos primeiro), linhas = títulos */}
      {(() => {
        const counts = new Map<string, number>()
        for (const w of data.winners) for (const id of w.userIds) counts.set(id, (counts.get(id) ?? 0) + 1)
        const holders = [...counts.entries()]
          .map(([id, n]) => ({ id, n, ...(people.get(id) ?? { name: '—', avatar: null }) }))
          .sort((x, y) => y.n - x.n || x.name.localeCompare(y.name))
        const maxN = holders[0]?.n ?? 0
        const owned = data.winners.filter(w => w.userIds.length > 0)
        const open  = data.winners.filter(w => w.userIds.length === 0)
        const defsOf = (uid: string) => owned.filter(w => w.userIds.includes(uid)).map(w => w.def)

        if (holders.length === 0) {
          return (
            <div className="text-[12px] text-muted py-6 text-center border border-dashed border-border rounded-sm">
              {tab === 'last' ? 'Ninguém conquistou título nessa semana.' : 'Ninguém conquistou título ainda. Bora estudar! ⚔️'}
            </div>
          )
        }

        return (
          <div className="overflow-x-auto -mx-1 px-1">
            <table className="w-full border-separate" style={{ borderSpacing: 0 }}>
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 bg-surface text-left align-bottom pb-2 pr-3 min-w-[150px]">
                    <span className="text-[10px] font-black uppercase tracking-widest text-muted">Título</span>
                  </th>
                  {holders.map(h => {
                    const lead = h.n === maxN
                    return (
                      <th key={h.id} className="align-bottom pb-2 px-1 min-w-[88px]">
                        <button
                          onClick={() => onOpen(h.id)}
                          className="w-full flex flex-col items-center gap-1 rounded-sm py-1.5 hover:bg-surface2 transition-colors"
                          title="Ver perfil"
                        >
                          <span className="relative">
                            {h.avatar
                              ? <img src={h.avatar} alt="" className="w-9 h-9 rounded-full object-cover"
                                  style={{ boxShadow: lead ? '0 0 0 2px #d4a017' : undefined }} />
                              : <span className="w-9 h-9 rounded-full bg-surface3 block" />}
                            {lead && <span className="absolute -top-2 -right-1.5 text-[13px]">👑</span>}
                          </span>
                          <span className={`text-[11px] font-bold leading-tight truncate max-w-[76px] ${h.id === myId ? 'text-primary' : 'text-text'}`}>
                            {h.name}{h.id === myId ? ' (você)' : ''}
                          </span>
                          <span className="max-w-[84px]"><TitleStars titles={defsOf(h.id)} size={12} center /></span>
                          <span className="text-[10px] text-muted font-bold tabular-nums">{h.n} {h.n === 1 ? 'título' : 'títulos'}</span>
                        </button>
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {owned.map(w => {
                  const empty = false
                  return (
                    <tr key={w.def.id} title={w.def.desc}>
                      <td className="sticky left-0 z-10 bg-surface border-t border-border/60 py-2.5 pr-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`text-[20px] leading-none shrink-0 ${empty ? 'opacity-40 grayscale' : ''}`}>{w.def.icon}</span>
                          <div className="min-w-0">
                            <div className="text-[13px] font-black leading-tight" style={{ color: empty ? 'rgb(var(--color-muted))' : w.def.color }}>
                              {w.def.label}
                            </div>
                            <div className="text-[11px] text-muted leading-snug mt-0.5">
                              {w.def.desc}
                            </div>
                          </div>
                        </div>
                      </td>
                      {holders.map(h => {
                        const has = w.userIds.includes(h.id)
                        return (
                          <td key={h.id} className="border-t border-border/60 py-2.5 px-1.5 text-center">
                            {has ? (
                              <span
                                className="title-badge inline-flex flex-col items-center rounded-sm px-2 py-1 leading-tight"
                                style={{ background: w.def.bg, color: w.def.color, border: `1px solid ${w.def.color}55` }}
                                title={`${w.def.label}: ${w.def.unit(w.value)}${w.detail ? ` de ${w.detail}` : ''}`}
                              >
                                <span className="text-[15px] leading-none">{w.def.icon}</span>
                                <span className="text-[12px] font-black tabular-nums whitespace-nowrap mt-0.5">
                                  {w.def.id === 'arrancada' ? `+${w.value}%` : w.def.id === 'inabalavel' ? `${w.value}d` : w.value}
                                </span>
                              </span>
                            ) : (
                              <span className="text-dim text-[12px]">·</span>
                            )}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {open.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mt-3 pt-3 border-t border-border/60">
                <span className="text-[11px] font-bold text-muted mr-1">{tab === 'last' ? 'Sem dono:' : 'Em aberto:'}</span>
                {open.map(w => (
                  <span key={w.def.id} title={w.def.desc}
                    className="inline-flex items-center gap-1 text-[11px] text-muted border border-dashed border-border rounded-full px-2 py-0.5">
                    <span className="grayscale opacity-60">{w.def.icon}</span>{w.def.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        )
      })()}
      {anyWinner && (
        <div className="text-[11px] text-muted">Cada título exige um mínimo. Empates dividem o título. Cada ★ é um título.</div>
      )}
    </div>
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
  const [discGeral,   setDiscGeral]   = useState<DiscIndex>(EMPTY_INDEX)
  const [discSeason,  setDiscSeason]  = useState<DiscIndex>(EMPTY_INDEX)
  const [discFilter,  setDiscFilter]  = useState<string | null>(null)   // chave da disciplina
  const [weeklyRows,  setWeeklyRows]  = useState<WeeklyRow[] | null>(null)
  const [achGeral,    setAchGeral]    = useState<Map<string, number> | null>(null)
  const [achSeason,   setAchSeason]   = useState<Map<string, number> | null>(null)
  const [loading,     setLoading]     = useState(true)
  const [error,       setError]       = useState<string | null>(null)
  const [editingName, setEditingName] = useState(false)
  const [nameValue,   setNameValue]   = useState('')
  const [saving,      setSaving]      = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  async function loadRanking() {
    setLoading(true)
    setError(null)
    const wb = weekBounds()
    const [g, t, x, dg, ds, wk, ag, as] = await Promise.all([
      supabase.rpc('get_ranking'),
      SEASON_START ? supabase.rpc('get_ranking_since', { p_since: SEASON_START }) : Promise.resolve({ data: [], error: null }),
      supabase.rpc('get_ranking_extras', { p_since: null }),
      supabase.rpc('get_ranking_disc', { p_since: null }),
      SEASON_START ? supabase.rpc('get_ranking_disc', { p_since: SEASON_START }) : Promise.resolve({ data: [], error: null }),
      supabase.rpc('get_weekly_stats', { p_start: wb.before }),
      supabase.rpc('get_ranking_achievements', { p_since: null }),
      SEASON_START ? supabase.rpc('get_ranking_achievements', { p_since: SEASON_START }) : Promise.resolve({ data: [], error: null }),
    ])
    setAchGeral(ag.error ? null : countAchievements((ag.data ?? []) as AchRow[]))
    setAchSeason(as.error ? null : countAchievements((as.data ?? []) as AchRow[]))
    setWeeklyRows(wk.error ? null : (wk.data ?? []) as WeeklyRow[])
    // Sem as funções ainda (SQL não aplicado): o ranking funciona, só sem os extras
    const rowsX = (x.error ? [] : (x.data ?? [])) as ExtrasRow[]
    setStudyDays(x.error ? null : new Map(rowsX.map(r => [r.user_id, r.study_days ?? []])))
    setDiscGeral(dg.error ? EMPTY_INDEX : buildDiscIndex((dg.data ?? []) as DiscRow[]))
    setDiscSeason(ds.error ? EMPTY_INDEX : buildDiscIndex((ds.data ?? []) as DiscRow[]))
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
  const discIdx   = mode === 'season' ? discSeason : discGeral
  // Selos: sempre a temporada atual, nas duas abas (sem temporada configurada, usa o geral)
  const sealIdx   = SEASON_START ? discSeason : discGeral
  const hasDisc   = discIdx.order.length > 0
  const activeKey = discFilter && discIdx.label.has(discFilter) ? discFilter : null
  const discLabel = activeKey ? discIdx.label.get(activeKey)! : ''

  // Números de cada usuário no recorte atual (todas as disciplinas ou uma só)
  const achMap = mode === 'season' && SEASON_START ? achSeason : achGeral
  const view = (e: RankingEntry) => {
    const um = discIdx.byUser.get(e.user_id)
    if (activeKey) {
      const s = um?.get(activeKey)
      return { questions: s?.questions ?? 0, conceitos: s?.conceitos ?? 0, discDays: s?.days ?? 0 }
    }
    let conceitos = 0
    um?.forEach(s => { conceitos += s.conceitos })
    return { questions: e.total_questions, conceitos, discDays: 0 }
  }
  // Disciplina principal (mais questões) de cada usuário no módulo
  const topDisc = (uid: string) => {
    let best: { key: string; questions: number } | null = null
    discIdx.byUser.get(uid)?.forEach((s, key) => {
      if (s.questions > 0 && (!best || s.questions > best.questions)) best = { key, questions: s.questions }
    })
    const b = best as { key: string; questions: number } | null
    return b ? { label: discIdx.label.get(b.key) ?? b.key, questions: b.questions } : null
  }

  // Títulos da semana: os da semana passada ficam como selo no ranking
  const wb = weekBounds()
  const daysMap = studyDays ?? new Map<string, string[]>()
  const titlesLast    = weeklyRows ? computeWeeklyTitles(wb.last, weekEnd(wb.last), weeklyRows, daysMap) : []
  const titlesCurrent = weeklyRows ? computeWeeklyTitles(wb.current, wb.today, weeklyRows, daysMap) : []
  const titlesOf = new Map<string, TitleDef[]>()
  for (const w of titlesLast) for (const uid of w.userIds) titlesOf.set(uid, [...(titlesOf.get(uid) ?? []), w.def])
  const starsOf = new Map<string, TitleDef[]>()
  for (const w of titlesCurrent) for (const uid of w.userIds) starsOf.set(uid, [...(starsOf.get(uid) ?? []), w.def])
  const people = new Map(geral.map(e => [e.user_id, { name: e.display_name, avatar: e.avatar_url }]))

  // Ordem: questões → conceitos → dias estudados → sequência (sem taxa de acerto)
  const entries = [...(mode === 'season' ? season : geral)]
    .filter(e => !activeKey || view(e).questions > 0 || view(e).conceitos > 0)
    .sort((a, b) => {
      const va = view(a), vb = view(b)
      if (vb.questions !== va.questions) return vb.questions - va.questions
      if (vb.conceitos !== va.conceitos) return vb.conceitos - va.conceitos
      const na = achMap?.get(a.user_id) ?? 0, nb = achMap?.get(b.user_id) ?? 0
      if (!activeKey && nb !== na) return nb - na
      const ca = consistency(a.user_id), cb = consistency(b.user_id)
      return cb.days - ca.days || cb.streak - ca.streak
    })
  // Patente sempre pela temporada atual (recomeça a cada temporada), nas duas abas
  const seasonTotal = new Map((SEASON_START ? season : geral).map(e => [e.user_id, e.total_questions]))

  return (
    <div className="max-w-2xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div className="text-[22px] font-black text-text tracking-tight">Ranking</div>
          <div className="text-[12px] text-muted mt-0.5">
            {activeKey
              ? `Quem mais estudou ${discLabel}${mode === 'season' ? ` desde ${SEASON_START_BR}` : ''}`
              : mode === 'season'
                ? `${CURRENT_SEASON.label} · conta só as questões desde ${SEASON_START_BR}`
                : 'Competição geral entre todos os usuários'}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {weeklyRows && !loading && (
            <button
              onClick={() => document.getElementById('titulos-semana')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="text-[11px] font-bold border rounded-sm px-3 py-1.5 transition-colors hover:brightness-110"
              style={{ color: '#b8860b', borderColor: 'rgba(212,160,23,0.45)', background: 'rgba(212,160,23,0.08)' }}
              title="Ver os títulos da semana"
            >
              🏅 Títulos da semana ↓
            </button>
          )}
          <button
            onClick={loadRanking}
            disabled={loading}
            className="text-[11px] text-muted hover:text-text border border-border rounded-sm px-3 py-1.5 transition-colors disabled:opacity-40"
          >
            {loading ? 'Atualizando…' : 'Atualizar'}
          </button>
        </div>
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

      {/* Filtro por disciplina */}
      {hasDisc && (
        <div className="-mx-1 px-1 overflow-x-auto">
          <div className="flex gap-1.5 w-max pb-1" role="tablist" aria-label="Filtrar por disciplina">
            {[null, ...discIdx.order].map(key => {
              const active = key === activeKey
              const label  = key ? discIdx.label.get(key) ?? key : 'Todas as disciplinas'
              return (
                <button
                  key={key ?? 'all'}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setDiscFilter(key)}
                  className={`inline-flex items-center gap-1.5 text-[12px] font-bold px-3 py-1.5 rounded-full border whitespace-nowrap transition-colors ${
                    active ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-surface text-muted hover:text-text'
                  }`}
                >
                  <span aria-hidden="true">{key ? getDiscIcon(label) : '🏆'}</span>
                  {label}
                </button>
              )
            })}
          </div>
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
          {activeKey ? `Ninguém estudou ${discLabel} ${mode === 'season' ? 'nesta temporada' : 'ainda'}.` : 'Nenhum usuário com sessões registradas ainda.'}
        </div>
      )}

      {/* Ranking */}
      {!loading && !error && entries.length > 0 && (
        <div className="space-y-2">
          {entries.map((entry, i) => {
            const isMe    = entry.user_id === userId
            const rank    = rankFromTotal(seasonTotal.get(entry.user_id) ?? 0, entry.big_goal)
            const posColor = i < 3 ? POS_COLOR[i] : 'rgb(var(--color-dim))'
            const posLabel = i < 3 ? POS_ICON[i]  : `#${i + 1}`
            const v        = view(entry)
            const streak   = studyDays ? consistency(entry.user_id).streak : 0
            const onFire   = streak >= ON_FIRE_MIN

            return (
              <div
                key={entry.user_id}
                onClick={() => { if (!editingName) navigate(`/perfil/${entry.user_id}`) }}
                title="Ver perfil"
                className={`relative isolate overflow-hidden bg-surface border rounded-sm p-4 flex flex-wrap items-center gap-x-4 gap-y-3 transition-all cursor-pointer hover:bg-surface2 ${onFire ? 'row-on-fire' : ''}`}
                style={onFire ? undefined : {
                  borderColor: isMe ? '#c8202f' : 'rgb(var(--color-border))',
                  boxShadow:   isMe ? '0 0 0 1px rgba(200,32,47,0.25)' : undefined,
                }}
              >
                {onFire && <RowFire />}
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
                    border: `2px solid ${isMe ? '#c8202f' : posColor}`,
                  }}
                >
                  {rank.avatar}
                  {entry.avatar_url && (
                    <img src={entry.avatar_url} alt={entry.display_name} className="absolute inset-0 w-full h-full object-cover" />
                  )}
                </div>

                {/* Nome + patente */}
                <div className="flex-1 min-w-[150px]">
                  {/* Estrelas: títulos que lidera nesta semana (ao vivo) */}
                  {(starsOf.get(entry.user_id)?.length ?? 0) > 0 && (
                    <div className="mb-0.5 leading-none">
                      <TitleStars titles={starsOf.get(entry.user_id)!} size={13} />
                    </div>
                  )}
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
                        style={{ color: isMe ? '#c8202f' : 'rgb(var(--color-text))' }}
                      >
                        {entry.display_name}
                        {isMe && <span className="font-normal text-muted text-[11px] ml-1">(você)</span>}
                      </span>
                      <MaturitySeals seals={maturitySeals(sealIdx, entry.user_id)} highlight={activeKey} />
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
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  {onFire && (
                    <span
                      className="onfire-chip inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black whitespace-nowrap"
                      title={`${streak} dias seguidos estudando: turbinado e imparável`}
                    >
                      <span aria-hidden="true">🔥</span>Imparável
                    </span>
                  )}
                  {(titlesOf.get(entry.user_id) ?? []).map(t => (
                    <span
                      key={t.id}
                      className="title-badge inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black whitespace-nowrap"
                      style={{ background: t.bg, color: t.color, border: `1px solid ${t.color}55` }}
                      title={`Título da semana passada: ${t.label} — ${t.desc}`}
                    >
                      <span aria-hidden="true">{t.icon}</span>{t.label}
                    </span>
                  ))}
                  {!activeKey && (() => {
                    const top = topDisc(entry.user_id)
                    if (!top) return null
                    return (
                      <div
                        className="inline-flex items-center gap-1.5 max-w-full rounded-full pl-1 pr-2.5 py-0.5 text-[11px] font-bold"
                        style={{ background: 'rgba(212,160,23,0.10)', border: '1px solid rgba(212,160,23,0.35)', color: '#b8860b' }}
                        title={`Disciplina com mais questões${mode === 'season' ? ' na temporada' : ''}: ${top.label} · ${top.questions} questões`}
                      >
                        <span className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] shrink-0"
                          style={{ background: 'rgba(212,160,23,0.18)' }}>
                          {getDiscIcon(top.label)}
                        </span>
                        <span className="truncate">{top.label}</span>
                        <span className="font-semibold opacity-70 shrink-0 tabular-nums">· {top.questions}q</span>
                      </div>
                    )
                  })()}
                  </div>
                </div>

                {/* Stats: volume + conceitos + constância (sem taxa de acerto) */}
                <div className="flex gap-4 sm:gap-5 shrink-0 text-right ml-auto">
                  <div>
                    <div className="text-[20px] font-black text-text tabular-nums leading-none">
                      {v.questions.toLocaleString('pt-BR')}
                    </div>
                    <div className="text-[9px] text-muted uppercase tracking-wider mt-0.5">
                      questões
                    </div>
                    {activeKey && (
                      <div className="text-[10px] text-dim tabular-nums mt-0.5">
                        {v.discDays} {v.discDays === 1 ? 'dia' : 'dias'}
                      </div>
                    )}
                  </div>
                  {hasDisc && (
                    <div title={`${v.conceitos} conceito(s) registrado(s)${activeKey ? ` em ${discLabel}` : ''}${mode === 'season' ? ' na temporada' : ''}`}>
                      <div className="text-[20px] font-black tabular-nums leading-none" style={{ color: v.conceitos > 0 ? '#7c5cd6' : 'rgb(var(--color-dim))' }}>
                        {v.conceitos.toLocaleString('pt-BR')}
                      </div>
                      <div className="text-[9px] text-muted uppercase tracking-wider mt-0.5">
                        {v.conceitos === 1 ? 'conceito' : 'conceitos'}
                      </div>
                    </div>
                  )}
                  {achMap && !activeKey && (() => {
                    const n = achMap.get(entry.user_id) ?? 0
                    return (
                      <div title={`${n} de ${ACHIEVEMENT_TOTAL} conquistas desbloqueadas${mode === 'season' ? ' na temporada' : ''}`}>
                        <div className="text-[20px] font-black tabular-nums leading-none" style={{ color: n > 0 ? '#b8860b' : 'rgb(var(--color-dim))' }}>
                          {n}<span className="text-[11px] font-bold opacity-60">/{ACHIEVEMENT_TOTAL}</span>
                        </div>
                        <div className="text-[9px] text-muted uppercase tracking-wider mt-0.5">
                          {n === 1 ? 'conquista' : 'conquistas'}
                        </div>
                      </div>
                    )
                  })()}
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
                          {c.days} {c.days === 1 ? 'dia estudado' : 'dias estudados'}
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
          {activeKey ? `Ordenado pelas questões de ${discLabel}, depois conceitos` : mode === 'season' ? `Ordenado pelas questões desde ${SEASON_START_BR}` : 'Ordenado por total de questões'} · Patente da temporada atual, pela meta individual de cada usuário
          {sealIdx.byUser.size > 0 && <> · <span style={{ color: MATURITY_TIERS[0].color }}>▢</span> selo de maturidade: {MATURITY_TIERS[0].min}+ questões na disciplina na temporada</>}
          {studyDays && <> · 🔥 bloco em chamas: {ON_FIRE_MIN}+ dias seguidos</>}
        </div>
      )}

      {/* Títulos da semana — abaixo do ranking; os selos já aparecem em cada pessoa */}
      {weeklyRows && !loading && (
        <div id="titulos-semana" className="scroll-mt-4 pt-2">
          <WeeklyTitlesCard
            last={{ monday: wb.last, winners: titlesLast }}
            current={{ monday: wb.current, winners: titlesCurrent }}
            people={people}
            myId={userId}
            onOpen={uid => navigate(`/perfil/${uid}`)}
          />
        </div>
      )}

    </div>
  )
}
