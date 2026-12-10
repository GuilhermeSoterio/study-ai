import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/store'
import { localDate, studyNow, currentStreakFrom } from '@/lib/utils'
import { rankFromTotal } from './Leaderboard'
import { CURRENT_SEASON, inSeason } from '@/lib/seasons'
import { CURRENT_SEASON_RANGE } from '@/lib/seasonScope'
import { getDiscIcon } from '@/lib/discIcon'
import { ConcursoBadge, useConcursos } from './ConcursoBadge'

// ── Tipos (espelham o JSON de get_user_profile) ──────────────────────────────

interface Agg { total: number; correct: number }
interface ProfileData {
  profile: {
    user_id: string; display_name: string; avatar_url: string | null
    joined_at: string; big_goal: number; daily_goal: number
  } | null
  totals: {
    questions: number; correct: number; sessions: number; study_days: number
    first_date: string | null; last_date: string | null
  }
  daily:   (Agg & { date: string })[]
  // days/first_date/last_date/by_hour: versão nova do SQL (podem faltar até ele ser aplicado)
  by_disc: (Agg & { disc: string; days?: number; last_date?: string })[]
  by_mat:  (Agg & { disc: string; mat: string; days?: number; first_date?: string; last_date?: string })[]
  by_hour?: { hour: number; total: number }[]
  errors:  { type: string; count: number }[]
  recent:  (Agg & { ts: number; date: string; disc: string; mat: string; banca: string | null; tema: string | null; error_type: string | null })[]
  counts:  { flashcards: number; conceitos: number; rank_cards: number }
}

const ERROR_LABEL: Record<string, string> = {
  nao_sabia:     'Não sabia',
  interpretacao: 'Interpretação',
  distracao:     'Distração',
  pegadinha:     'Pegadinha',
  tempo:         'Tempo',
}

const GREEN = '#4a7c59'
const pct = (a: Agg) => (a.total > 0 ? Math.round((a.correct / a.total) * 100) : 0)
const accColor = (p: number) => (p >= 75 ? GREEN : p >= 50 ? '#d4a017' : '#c0392b')
const fmtDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}


function bestStreak(sorted: string[]): number {
  let best = 0, run = 0, prev: Date | null = null
  for (const s of sorted) {
    const d = new Date(`${s}T12:00:00`)
    run = prev && Math.round((d.getTime() - prev.getTime()) / 86_400_000) === 1 ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}

// ── Peças visuais ─────────────────────────────────────────────────────────────

function Card({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="bg-surface border border-border rounded-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-[11px] font-black uppercase tracking-widest text-muted">{title}</div>
        {right}
      </div>
      {children}
    </div>
  )
}

function Stat({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="bg-surface border border-border rounded-card px-4 py-3">
      <div className="text-[10px] font-bold uppercase tracking-wider text-muted">{label}</div>
      <div className="text-[22px] font-black tabular-nums leading-tight mt-1" style={{ color: color ?? 'rgb(var(--color-text))' }}>
        {value}
      </div>
      {sub && <div className="text-[10px] text-dim mt-0.5">{sub}</div>}
    </div>
  )
}

// Barras verticais de questões por dia (uma série, uma cor) com tooltip no hover.
function DailyChart({ daily, days, showAcc }: { daily: ProfileData['daily']; days: number; showAcc: boolean }) {
  const [hover, setHover] = useState<number | null>(null)

  const series = useMemo(() => {
    const byDate = new Map(daily.map(d => [d.date, d]))
    const out: (Agg & { date: string })[] = []
    const day = studyNow()
    day.setDate(day.getDate() - (days - 1))
    for (let i = 0; i < days; i++) {
      const key = localDate(day)
      const d = byDate.get(key)
      out.push({ date: key, total: d?.total ?? 0, correct: d?.correct ?? 0 })
      day.setDate(day.getDate() + 1)
    }
    return out
  }, [daily, days])

  const max = Math.max(...series.map(s => s.total), 1)
  const h = hover !== null ? series[hover] : null

  return (
    <div className="space-y-2">
      <div className="h-5 text-[11px] text-muted">
        {h
          ? <><span className="text-text font-semibold">{fmtDate(h.date)}</span> · {h.total} questões{showAcc && h.total > 0 && <> · {pct(h)}% de acerto</>}</>
          : <>Passe o mouse sobre uma barra para ver o dia</>}
      </div>
      <div className="flex items-end h-36 border-b border-border" style={{ gap: 2 }} onMouseLeave={() => setHover(null)}>
        {series.map((s, i) => (
          <div
            key={s.date}
            className="flex-1 h-full flex items-end cursor-default"
            onMouseEnter={() => setHover(i)}
          >
            <div
              className="w-full transition-opacity"
              style={{
                height: s.total > 0 ? `${Math.max(3, (s.total / max) * 100)}%` : 0,
                background: GREEN,
                borderRadius: '4px 4px 0 0',
                opacity: hover === null || hover === i ? 1 : 0.45,
              }}
            />
          </div>
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-dim">
        <span>{fmtDate(series[0].date)}</span>
        <span>máx. {max} q/dia</span>
        <span>hoje</span>
      </div>
    </div>
  )
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const weekdayOf = (iso: string) => new Date(`${iso}T12:00:00`).getDay()
const daysAgo = (iso: string) =>
  Math.round((new Date(`${localDate()}T12:00:00`).getTime() - new Date(`${iso}T12:00:00`).getTime()) / 86_400_000)
const agoLabel = (iso?: string) => {
  if (!iso) return '—'
  const n = daysAgo(iso)
  return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : `há ${n} dias`
}

// Calendário de frequência (estilo contribuições): colunas = semanas, linhas = dias.
function FreqCalendar({ daily, weeks = 18 }: { daily: ProfileData['daily']; weeks?: number }) {
  const [hover, setHover] = useState<{ date: string; total: number } | null>(null)
  const { cols, max } = useMemo(() => {
    const byDate = new Map(daily.map(d => [d.date, d.total]))
    const end = studyNow()
    const start = new Date(end)
    start.setDate(start.getDate() - end.getDay() - (weeks - 1) * 7) // domingo de N semanas atrás
    const cols: { date: string; total: number; future: boolean }[][] = []
    const d = new Date(start)
    const today = localDate()
    for (let w = 0; w < weeks; w++) {
      const col = []
      for (let i = 0; i < 7; i++) {
        const key = localDate(d)
        col.push({ date: key, total: byDate.get(key) ?? 0, future: key > today })
        d.setDate(d.getDate() + 1)
      }
      cols.push(col)
    }
    const max = Math.max(...cols.flat().map(c => c.total), 1)
    return { cols, max }
  }, [daily, weeks])

  const level = (t: number) => (t <= 0 ? 0 : t < max * 0.25 ? 1 : t < max * 0.5 ? 2 : t < max * 0.75 ? 3 : 4)
  const BG = ['rgb(var(--color-surface3))', '#4a7c5940', '#4a7c5970', '#4a7c59b0', '#4a7c59']

  return (
    <div className="space-y-2">
      <div className="h-4 text-[11px] text-muted">
        {hover
          ? <><span className="text-text font-semibold">{fmtDate(hover.date)}</span> ({WEEKDAYS[weekdayOf(hover.date)]}) · {hover.total} questões</>
          : <>Últimas {weeks} semanas</>}
      </div>
      <div className="flex gap-2">
        <div className="grid grid-rows-7 gap-[3px] text-[9px] text-dim pr-0.5">
          {WEEKDAYS.map((w, i) => <span key={w} className="h-[13px] leading-[13px]">{i % 2 === 1 ? w : ''}</span>)}
        </div>
        <div className="flex gap-[3px] overflow-x-auto" onMouseLeave={() => setHover(null)}>
          {cols.map((col, ci) => (
            <div key={ci} className="grid grid-rows-7 gap-[3px]">
              {col.map(c => (
                <div
                  key={c.date}
                  onMouseEnter={() => !c.future && setHover(c)}
                  className="w-[13px] h-[13px] rounded-[3px]"
                  style={{ background: c.future ? 'transparent' : BG[level(c.total)] }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-1 text-[9px] text-dim justify-end">
        menos {BG.map((b, i) => <span key={i} className="w-[10px] h-[10px] rounded-[2px] inline-block" style={{ background: b }} />)} mais
      </div>
    </div>
  )
}

// Barras verticais simples com rótulo embaixo e valor no hover.
function MiniBars({ items, unit = 'q' }: { items: { label: string; value: number; hint?: string }[]; unit?: string }) {
  const max = Math.max(...items.map(i => i.value), 1)
  const top = items.reduce((b, i) => (i.value > b.value ? i : b), items[0])
  return (
    <div className="space-y-1">
      <div className="flex items-end h-24 gap-1 border-b border-border">
        {items.map(i => (
          <div key={i.label} className="flex-1 h-full flex items-end" title={`${i.hint ?? i.label}: ${i.value.toLocaleString('pt-BR')} ${unit}`}>
            <div
              className="w-full rounded-t-[3px]"
              style={{
                height: i.value > 0 ? `${Math.max(4, (i.value / max) * 100)}%` : 0,
                background: i === top && i.value > 0 ? '#d4a017' : GREEN,
                opacity: i === top ? 1 : 0.75,
              }}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-1">
        {items.map(i => <span key={i.label} className="flex-1 text-center text-[9px] text-dim">{i.label}</span>)}
      </div>
    </div>
  )
}

// Disciplina expansível com as matérias estudadas.
function DiscDetail({
  disc, mats, max, total, showAcc,
}: {
  disc: ProfileData['by_disc'][number]
  mats: ProfileData['by_mat']
  max: number
  total: number
  showAcc: boolean
}) {
  const [open, setOpen] = useState(false)
  const share = total > 0 ? Math.round((disc.total / total) * 100) : 0
  const matMax = Math.max(...mats.map(m => m.total), 1)
  const p = pct(disc)
  return (
    <div className="border border-border/70 rounded-md overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full text-left px-3 py-2.5 hover:bg-surface2 transition-colors space-y-1.5"
      >
        <div className="flex items-center gap-2">
          <span className="text-[14px] shrink-0">{getDiscIcon(disc.disc)}</span>
          <span className="text-[12px] font-bold text-text min-w-0 flex-1 break-words">{disc.disc}</span>
          <span className="text-[11px] tabular-nums text-muted shrink-0">
            <span className="font-black text-text">{disc.total.toLocaleString('pt-BR')}</span>q · {share}%
            {showAcc && <> · <span className="font-bold" style={{ color: accColor(p) }}>{p}%</span></>}
          </span>
          <span className={`text-[10px] text-dim transition-transform ${open ? 'rotate-90' : ''}`}>▶</span>
        </div>
        <div className="h-1.5 bg-surface3 rounded-full overflow-hidden">
          <div className="h-full rounded-full" style={{ width: `${(disc.total / max) * 100}%`, background: GREEN }} />
        </div>
        <div className="flex flex-wrap gap-x-3 text-[10px] text-dim">
          <span>{mats.length} {mats.length === 1 ? 'matéria' : 'matérias'}</span>
          {disc.days != null && <span>{disc.days} {disc.days === 1 ? 'dia' : 'dias'} de estudo</span>}
          {disc.last_date && <span>último: {agoLabel(disc.last_date)}</span>}
        </div>
      </button>
      {open && (
        <div className="px-3 pb-3 pt-1 space-y-2 bg-surface2/40">
          {mats.map(m => {
            const mp = pct(m)
            return (
              <div key={m.mat} className="space-y-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[12px] text-text min-w-0 break-words">{m.mat}</span>
                  <span className="text-[11px] tabular-nums text-muted shrink-0">
                    {m.total}q
                    {showAcc && <> · <span className="font-bold" style={{ color: accColor(mp) }}>{mp}%</span></>}
                  </span>
                </div>
                <div className="h-1 bg-surface3 rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${(m.total / matMax) * 100}%`, background: '#4a7c59aa' }} />
                </div>
                {(m.days != null || m.last_date) && (
                  <div className="text-[10px] text-dim">
                    {m.days != null && <>{m.days} {m.days === 1 ? 'dia' : 'dias'}</>}
                    {m.first_date && <> · desde {fmtDate(m.first_date)}</>}
                    {m.last_date && <> · último {agoLabel(m.last_date)}</>}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ── Tela ──────────────────────────────────────────────────────────────────────

function extraStats(data: ProfileData, dates: string[]) {
  const sumRange = (from: number, to: number) =>
    data.daily.reduce((s, d) => { const n = daysAgo(d.date); return n >= from && n <= to ? s + d.total : s }, 0)
  const last7 = sumRange(0, 6)
  const prev7 = sumRange(7, 13)
  const days30 = dates.filter(d => daysAgo(d) <= 29).length
  const bestDay = data.daily.reduce<{ date: string; total: number } | null>((b, d) => (!b || d.total > b.total ? d : b), null)
  const weekday = WEEKDAYS.map((label, i) => ({
    label, hint: label,
    value: data.daily.filter(d => weekdayOf(d.date) === i).reduce((s, d) => s + d.total, 0),
  }))
  const hours = data.by_hour ?? []
  // Faixas de 3h para o gráfico de horário (madrugada → noite)
  const hourBands = Array.from({ length: 8 }, (_, b) => ({
    label: `${String(b * 3).padStart(2, '0')}h`,
    hint: `${String(b * 3).padStart(2, '0')}h–${String(b * 3 + 2).padStart(2, '0')}h59`,
    value: hours.filter(h => Math.floor(h.hour / 3) === b).reduce((s, h) => s + Number(h.total), 0),
  }))
  const peakBand = hourBands.reduce((b, h) => (h.value > b.value ? h : b), hourBands[0])
  const topWeekday = weekday.reduce((b, w) => (w.value > b.value ? w : b), weekday[0])
  const weeksActive = dates.length > 0 ? Math.max(1, Math.ceil((daysAgo(dates[0]) + 1) / 7)) : 1
  return {
    last7, prev7,
    trend: prev7 > 0 ? Math.round(((last7 - prev7) / prev7) * 100) : null,
    days30,
    bestDay,
    weekday, topWeekday,
    hourBands, peakBand, hasHours: hours.length > 0,
    perWeek: Math.round(dates.length / weeksActive * 10) / 10,
    matCount: data.by_mat.length,
  }
}

const MIN_Q_MAT = 10 // mínimo de questões para entrar em pontos fortes/fracos

export function PerfilUsuario() {
  const { userId: profileId } = useParams<{ userId: string }>()
  const navigate = useNavigate()
  const myId     = useStore(s => s.userId)

  const [data,    setData]    = useState<ProfileData | null>(null)
  const [error,   setError]   = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [days,    setDays]    = useState(60)
  const [discFilter, setDiscFilter] = useState<string>('')
  const concursos = useConcursos(profileId)

  useEffect(() => {
    if (!profileId) return
    setLoading(true)
    setError(null)
    supabase.rpc('get_user_profile', { p_user_id: profileId }).then(({ data, error }) => {
      if (error) setError(
        /not authenticated/i.test(error.message)
          ? 'Sua sessão expirou. Saia e entre de novo para ver os perfis.'
          : `Não foi possível carregar o perfil (${error.message}).`,
      )
      else setData(data as ProfileData)
      setLoading(false)
    })
  }, [profileId])

  const derived = useMemo(() => {
    if (!data) return null
    const dates  = data.daily.filter(d => d.total > 0).map(d => d.date).sort()
    const set    = new Set(dates)
    const mats   = data.by_mat.filter(m => m.total >= MIN_Q_MAT)
    const byAcc  = [...mats].sort((a, b) => pct(b) - pct(a) || b.total - a.total)
    return {
      streak:     currentStreakFrom(set),
      best:       bestStreak(dates),
      strong:     byAcc.slice(0, 5),
      weak:       [...byAcc].reverse().slice(0, 5),
      avgPerDay:  data.totals.study_days > 0 ? Math.round(data.totals.questions / data.totals.study_days) : 0,
      errorTotal: data.errors.reduce((s, e) => s + e.count, 0),
      ...extraStats(data, dates),
    }
  }, [data])

  if (loading) return <div className="py-20 text-center text-muted text-[12px]">Carregando perfil…</div>
  if (error || !data || !data.profile || !derived) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <button onClick={() => navigate('/ranking')} className="text-[12px] text-muted hover:text-text">← Ranking</button>
        <div className="bg-danger/10 border border-danger/30 rounded-sm p-4 text-[12px] text-danger">
          {error ?? 'Usuário não encontrado.'}
        </div>
      </div>
    )
  }

  const { profile, totals, counts } = data
  const accuracy = pct({ total: totals.questions, correct: totals.correct })
  // Patente é da temporada atual
  const seasonQ  = data.daily.filter(d => inSeason(d.date, CURRENT_SEASON_RANGE)).reduce((s, d) => s + d.total, 0)
  const rank     = rankFromTotal(seasonQ, profile.big_goal)
  const isMe     = profile.user_id === myId
  // Taxa de acerto é pessoal: só aparece no próprio perfil
  const showAcc  = isMe
  const discMax  = Math.max(...data.by_disc.map(d => d.total), 1)
  const recent   = discFilter ? data.recent.filter(r => r.disc === discFilter) : data.recent

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <button onClick={() => navigate('/ranking')} className="text-[12px] text-muted hover:text-text">← Ranking</button>

      <div className="grid lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)] gap-5 items-start">

        {/* ── Coluna lateral: foto em destaque ─────────────────────────────── */}
        <aside className="lg:sticky lg:top-4 space-y-3">
          <div className="bg-surface border border-border rounded-card overflow-hidden">
            {/* Faixa na cor da patente */}
            <div className="h-1.5" style={{ background: rank.color }} />

            {/* Foto grande */}
            <div className="relative aspect-[4/5] bg-surface2 flex items-center justify-center select-none">
              <span className="text-[96px] leading-none opacity-80">{rank.avatar}</span>
              {profile.avatar_url && (
                <img
                  src={profile.avatar_url}
                  alt={profile.display_name}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}
              {/* Selo da patente sobre a foto */}
              <div
                className="absolute left-3 bottom-3 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold backdrop-blur-sm"
                style={{ background: 'rgba(15,15,20,0.72)', color: rank.color, border: `1px solid ${rank.color}66` }}
              >
                <span>{rank.insig}</span>
                <span>{rank.name}</span>
              </div>
            </div>

            {/* Identidade */}
            <div className="p-4 space-y-3">
              <div>
                <div className="text-[22px] font-black text-text leading-tight break-words">
                  {profile.display_name}
                </div>
                {concursos.get(profile.user_id) && (
                  <div className="mt-1.5"><ConcursoBadge name={concursos.get(profile.user_id)} /></div>
                )}
                {isMe && <div className="text-[11px] text-muted mt-0.5">Este é o seu perfil</div>}
              </div>

              {/* Progresso da meta */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-muted">Meta da {CURRENT_SEASON.label}: {seasonQ.toLocaleString('pt-BR')} / {profile.big_goal.toLocaleString('pt-BR')}</span>
                  <span className="font-bold tabular-nums" style={{ color: rank.color }}>{rank.pct}%</span>
                </div>
                <div className="h-2 bg-surface3 rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${rank.pct}%`, background: rank.color }} />
                </div>
              </div>

              <div className="border-t border-border/60 pt-3 space-y-1.5 text-[12px]">
                <div className="flex justify-between gap-3">
                  <span className="text-muted">Membro desde</span>
                  <span className="text-text tabular-nums">{fmtDate(profile.joined_at)}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted">Último estudo</span>
                  <span className="text-text tabular-nums">{totals.last_date ? fmtDate(totals.last_date) : '—'}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted">Meta diária</span>
                  <span className="text-text tabular-nums">{profile.daily_goal} q</span>
                </div>
              </div>
            </div>
          </div>

          {/* Material de estudo */}
          <div className="bg-surface border border-border rounded-card p-4 space-y-2">
            <div className="text-[11px] font-black uppercase tracking-widest text-muted">Material de estudo</div>
            {([
              ['Flashcards', counts.flashcards],
              ['Conceitos',  counts.conceitos],
              ['EloCards',   counts.rank_cards],
            ] as const).map(([label, n]) => (
              <div key={label} className="flex justify-between text-[12px]">
                <span className="text-muted">{label}</span>
                <span className="font-bold text-text tabular-nums">{n.toLocaleString('pt-BR')}</span>
              </div>
            ))}
          </div>
        </aside>

        {/* ── Conteúdo ─────────────────────────────────────────────────────── */}
        <div className="space-y-4 min-w-0">

      {/* KPIs */}
      <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 ${showAcc ? 'xl:grid-cols-5' : 'xl:grid-cols-4'}`}>
        <Stat label="Questões"       value={totals.questions.toLocaleString('pt-BR')} sub={showAcc ? `${totals.correct.toLocaleString('pt-BR')} acertos` : undefined} />
        {showAcc && <Stat label="Acerto" value={`${accuracy}%`} color={totals.questions > 0 ? accColor(accuracy) : undefined} />}
        <Stat label="Sessões"        value={totals.sessions.toLocaleString('pt-BR')} />
        <Stat label="Dias estudados" value={totals.study_days.toLocaleString('pt-BR')} sub={`média ${derived.avgPerDay} q/dia`} />
        <Stat label="Sequência"      value={`${derived.streak} ${derived.streak === 1 ? 'dia' : 'dias'}`} sub={`recorde: ${derived.best}`} />
      </div>

      {totals.questions > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
          <Stat label={CURRENT_SEASON.label} value={seasonQ.toLocaleString('pt-BR')} sub="questões na temporada" />
          <Stat
            label="Últimos 7 dias"
            value={derived.last7.toLocaleString('pt-BR')}
            sub={derived.trend === null ? 'questões' : `${derived.trend >= 0 ? '▲' : '▼'} ${Math.abs(derived.trend)}% vs semana anterior`}
            color={derived.trend === null ? undefined : derived.trend >= 0 ? GREEN : '#c0392b'}
          />
          <Stat label="Constância" value={`${derived.days30}/30`} sub="dias estudados no último mês" />
          <Stat label="Melhor dia" value={derived.bestDay ? derived.bestDay.total.toLocaleString('pt-BR') : '—'} sub={derived.bestDay ? fmtDate(derived.bestDay.date) : undefined} />
          <Stat label="Por semana" value={`${derived.perWeek.toLocaleString('pt-BR')} dias`} sub="média de dias de estudo" />
          <Stat label="Matérias" value={derived.matCount.toLocaleString('pt-BR')} sub={`em ${data.by_disc.length} disciplinas`} />
        </div>
      )}

      {totals.questions === 0 ? (
        <div className="bg-surface border border-border rounded-card py-14 text-center text-muted text-[12px]">
          {profile.display_name} ainda não registrou nenhuma questão.
        </div>
      ) : (
        <>
          {/* Atividade diária */}
          <Card
            title="Questões por dia"
            right={
              <div className="flex gap-1">
                {[30, 60, 90].map(n => (
                  <button
                    key={n}
                    onClick={() => setDays(n)}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-sm border transition-colors ${
                      days === n ? 'border-primary text-primary bg-primary/10' : 'border-border text-muted hover:text-text'
                    }`}
                  >{n}d</button>
                ))}
              </div>
            }
          >
            <DailyChart daily={data.daily} days={days} showAcc={showAcc} />
          </Card>

          {/* Frequência */}
          <Card title="Frequência">
            <div className="grid xl:grid-cols-[auto_minmax(0,1fr)] gap-6 items-start">
              <FreqCalendar daily={data.daily} />
              <div className={`grid gap-5 ${derived.hasHours ? 'sm:grid-cols-2' : ''}`}>
                <div className="space-y-2">
                  <div className="text-[11px] text-muted">
                    Dia da semana favorito: <span className="font-bold text-text">{derived.topWeekday.value > 0 ? derived.topWeekday.label : '—'}</span>
                  </div>
                  <MiniBars items={derived.weekday} />
                </div>
                {derived.hasHours && (
                  <div className="space-y-2">
                    <div className="text-[11px] text-muted">
                      Horário de pico: <span className="font-bold text-text">{derived.peakBand.hint}</span>
                    </div>
                    <MiniBars items={derived.hourBands} />
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Matérias por disciplina (clique para abrir) */}
          <Card title="Matérias estudadas" right={<span className="text-[10px] text-dim">clique na disciplina para ver as matérias</span>}>
            <div className="grid xl:grid-cols-2 gap-2 items-start">
              {data.by_disc.map(d => (
                <DiscDetail
                  key={d.disc}
                  disc={d}
                  mats={data.by_mat.filter(m => m.disc === d.disc)}
                  max={discMax}
                  total={totals.questions}
                  showAcc={showAcc}
                />
              ))}
            </div>
          </Card>

          {/* Erros: pessoal, só no próprio perfil */}
          {showAcc && (
            <Card title="Tipos de erro">
              {data.errors.length === 0 ? (
                <div className="text-[12px] text-muted py-4 text-center">Nenhum erro classificado.</div>
              ) : (
                <div className="space-y-3">
                  {data.errors.map(e => (
                    <div key={e.type} className="space-y-1">
                      <div className="flex justify-between text-[12px]">
                        <span className="font-semibold text-text">{ERROR_LABEL[e.type] ?? e.type}</span>
                        <span className="text-muted tabular-nums">
                          {e.count} · {Math.round((e.count / derived.errorTotal) * 100)}%
                        </span>
                      </div>
                      <div className="h-1.5 bg-surface3 rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${(e.count / derived.errorTotal) * 100}%`, background: GREEN }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* Pontos fortes / fracos (baseados em acerto: só no próprio perfil) */}
          {showAcc && <div className="grid xl:grid-cols-2 gap-4">
            {([
              ['Pontos fortes', derived.strong],
              ['Pontos a melhorar', derived.weak],
            ] as const).map(([title, list]) => (
              <Card key={title} title={title} right={<span className="text-[10px] text-dim">matérias com {MIN_Q_MAT}+ questões</span>}>
                {list.length === 0 ? (
                  <div className="text-[12px] text-muted py-4 text-center">Ainda sem volume suficiente.</div>
                ) : (
                  <div className="space-y-2">
                    {list.map(m => {
                      const p = pct(m)
                      return (
                        <div key={`${m.disc}__${m.mat}`} className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[12px] font-semibold text-text truncate">{m.mat}</div>
                            <div className="text-[10px] text-muted truncate">{m.disc} · {m.total}q</div>
                          </div>
                          <span className="text-[12px] font-black tabular-nums shrink-0" style={{ color: accColor(p) }}>{p}%</span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </Card>
            ))}
          </div>}

          {/* Histórico */}
          <Card
            title="Histórico recente"
            right={
              <select
                value={discFilter}
                onChange={e => setDiscFilter(e.target.value)}
                className="bg-surface2 border border-border rounded px-2 py-1 text-[11px] text-text focus:outline-none focus:border-primary"
              >
                <option value="">Todas as disciplinas</option>
                {data.by_disc.map(d => <option key={d.disc} value={d.disc}>{d.disc}</option>)}
              </select>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-wider text-muted border-b border-border">
                    <th className="py-2 pr-3 font-bold">Data</th>
                    <th className="py-2 pr-3 font-bold">Matéria</th>
                    <th className="py-2 pr-3 font-bold">Banca</th>
                    <th className="py-2 pr-3 font-bold text-right">Questões</th>
                    {showAcc && <th className="py-2 pr-3 font-bold text-right">Acerto</th>}
                    {showAcc && <th className="py-2 font-bold">Erro</th>}
                  </tr>
                </thead>
                <tbody>
                  {recent.map((r, i) => {
                    const p = pct(r)
                    return (
                      <tr key={`${r.ts}-${i}`} className="border-b border-border/50 last:border-0">
                        <td className="py-2 pr-3 text-muted tabular-nums whitespace-nowrap">{fmtDate(r.date)}</td>
                        <td className="py-2 pr-3">
                          <div className="text-text font-medium">{r.mat}</div>
                          <div className="text-[10px] text-muted">{r.disc}{r.tema ? ` · ${r.tema}` : ''}</div>
                        </td>
                        <td className="py-2 pr-3 text-muted">{r.banca ?? '—'}</td>
                        <td className="py-2 pr-3 text-right tabular-nums text-text">{showAcc ? `${r.correct}/${r.total}` : r.total}</td>
                        {showAcc && <td className="py-2 pr-3 text-right tabular-nums font-bold" style={{ color: accColor(p) }}>{p}%</td>}
                        {showAcc && <td className="py-2 text-muted">{r.error_type ? ERROR_LABEL[r.error_type] ?? r.error_type : '—'}</td>}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {recent.length === 0 && <div className="text-[12px] text-muted py-4 text-center">Nenhuma sessão.</div>}
            </div>
            <div className="text-[10px] text-dim">Últimas 50 sessões registradas.</div>
          </Card>
        </>
      )}
        </div>
      </div>
    </div>
  )
}
