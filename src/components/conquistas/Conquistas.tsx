import { useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/store'
import { SeasonScope } from '@/lib/seasonScope'
import { CURRENT_SEASON } from '@/lib/seasons'
import {
  TITLE_DEFS, computeWeeklyTitles, weekBounds, weekEnd,
  type TitleDef, type TitleId, type WeeklyRow,
} from '@/lib/weeklyTitles'
import { AchievementGallery } from '@/components/dashboard/AchievementGallery'

// Página de Conquistas: no topo, os Troféus e Títulos (títulos semanais que a
// pessoa já ganhou, com o mesmo cálculo do Ranking); abaixo, a galeria de
// conquistas da temporada.

const fmtDM = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const fmtWeek = (monday: string) => `${fmtDM(monday)} – ${fmtDM(weekEnd(monday))}`

const addDays = (date: string, n: number) => {
  const d = new Date(date + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Segunda-feira da semana em que a temporada atual começou: só as semanas a
// partir dela contam nos Troféus e Títulos (null = sem temporada, desde sempre).
const SEASON_MONDAY = (() => {
  if (!CURRENT_SEASON.start) return null
  const d = new Date(CURRENT_SEASON.start + 'T12:00:00')
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
})()

interface WonTitle { def: TitleDef; value: number; detail?: string; shared: boolean }
interface WeekWin  { monday: string; titles: WonTitle[] }

interface TitleData {
  history: WeekWin[]       // semanas fechadas com título, da mais recente para a mais antiga
  leading: WonTitle[]      // títulos que lidera na semana em disputa
}

function useTitleHistory(userId: string | null) {
  const [data,  setData]  = useState<TitleData | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!userId) return
    let alive = true
    ;(async () => {
      const [wk, x] = await Promise.all([
        // uma semana antes do início: a Arrancada compara com a semana anterior
        supabase.rpc('get_weekly_stats', { p_start: SEASON_MONDAY ? addDays(SEASON_MONDAY, -7) : '2000-01-01' }),
        supabase.rpc('get_ranking_extras', { p_since: null }),
      ])
      if (!alive) return
      if (wk.error || x.error) { setError(true); return }

      const rows = (wk.data ?? []) as WeeklyRow[]
      const days = new Map<string, string[]>(
        ((x.data ?? []) as { user_id: string; study_days: string[] | null }[])
          .map(r => [r.user_id, r.study_days ?? []]),
      )
      const wb = weekBounds()

      const mine = (monday: string, asOf: string): WonTitle[] =>
        computeWeeklyTitles(monday, asOf, rows, days)
          .filter(w => w.userIds.includes(userId))
          .map(w => ({ def: w.def, value: w.value, detail: w.detail, shared: w.userIds.length > 1 }))

      // Semanas fechadas da temporada (ou desde a primeira com dados), até a passada
      const first = SEASON_MONDAY
        ?? rows.reduce((min, r) => (r.week_start < min ? r.week_start : min), wb.last)
      const history: WeekWin[] = []
      for (let m = wb.last; m >= first; m = addDays(m, -7)) {
        const titles = mine(m, weekEnd(m))
        if (titles.length) history.push({ monday: m, titles })
      }
      setData({ history, leading: mine(wb.current, wb.today) })
    })()
    return () => { alive = false }
  }, [userId])

  return { data, error }
}

// ── Troféus e Títulos ─────────────────────────────────────────────────────────

function TitleChip({ t }: { t: WonTitle }) {
  return (
    <span
      className="title-badge inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black whitespace-nowrap"
      style={{ background: `${t.def.color}33`, color: '#f7ece4', border: `1px solid ${t.def.color}aa` }}
      title={`${t.def.label}: ${t.def.desc}${t.shared ? ' (dividido)' : ''}`}
    >
      <span aria-hidden="true">{t.def.icon}</span>
      {t.def.label}
      <span className="font-semibold opacity-75">· {t.def.unit(t.value)}{t.detail ? ` em ${t.detail}` : ''}</span>
      {t.shared && <span className="font-semibold opacity-60">· dividido</span>}
    </span>
  )
}

function TrophyCase({ data }: { data: TitleData }) {
  const stats = useMemo(() => {
    const count = new Map<TitleId, number>()
    const last  = new Map<TitleId, string>()
    for (const w of data.history) {
      for (const t of w.titles) {
        count.set(t.def.id, (count.get(t.def.id) ?? 0) + 1)
        if (!last.has(t.def.id)) last.set(t.def.id, w.monday)   // history vem do mais recente
      }
    }
    const total = [...count.values()].reduce((a, b) => a + b, 0)
    return { count, last, total }
  }, [data])

  // Conquistados primeiro (mais vezes), depois os que faltam, na ordem do catálogo
  const shelf = [...TITLE_DEFS].sort((a, b) => (stats.count.get(b.id) ?? 0) - (stats.count.get(a.id) ?? 0))

  return (
    <div className="space-y-5">
      {/* Números */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { label: 'Títulos conquistados', value: stats.total },
          { label: 'Títulos diferentes',  value: `${stats.count.size}/${TITLE_DEFS.length}` },
          { label: 'Semanas com título',  value: data.history.length },
          { label: 'Liderando agora',     value: data.leading.length },
        ].map(s => (
          <div key={s.label} className="rounded-lg px-3 py-2.5" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.09)' }}>
            <div className="text-[22px] font-black tabular-nums leading-none" style={{ color: 'rgba(245,208,107,0.98)' }}>{s.value}</div>
            <div className="text-[10px] uppercase tracking-wider font-bold mt-1" style={{ color: 'rgba(225,205,190,0.7)' }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Em disputa nesta semana */}
      <div className="space-y-2">
        <div className="text-[11px] font-black uppercase tracking-wider" style={{ color: 'rgba(245,208,107,0.95)' }}>
          ⚔️ Em disputa nesta semana
        </div>
        {data.leading.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {data.leading.map(t => <TitleChip key={t.def.id} t={t} />)}
          </div>
        ) : (
          <div className="text-[12px]" style={{ color: 'rgba(225,205,190,0.7)' }}>
            Você ainda não lidera nenhum título nesta semana. Eles são entregues no domingo à noite.
          </div>
        )}
      </div>

      {/* Estante */}
      <div className="space-y-2">
        <div className="text-[11px] font-black uppercase tracking-wider" style={{ color: 'rgba(245,208,107,0.95)' }}>
          🏆 Estante de troféus
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {shelf.map(def => {
            const n = stats.count.get(def.id) ?? 0
            const won = n > 0
            return (
              <div
                key={def.id}
                className={`relative rounded-xl px-3 py-3 flex flex-col items-center text-center gap-1 ${won ? 'kintsugi-shine' : ''}`}
                style={won
                  ? { background: `${def.color}2e`, border: `1px solid ${def.color}aa`, boxShadow: `0 0 16px ${def.color}33` }
                  : { background: 'rgba(255,255,255,0.03)', border: '1px dashed rgba(255,255,255,0.12)' }}
                title={def.desc}
              >
                <span className="text-[28px] leading-none select-none" style={won ? undefined : { filter: 'grayscale(1)', opacity: 0.35 }}>
                  {def.icon}
                </span>
                <span className="text-[12px] font-black leading-tight" style={{ color: won ? '#f7ece4' : 'rgba(225,205,190,0.55)' }}>
                  {def.label}
                </span>
                {won ? (
                  <>
                    <span className="text-[11px] font-black px-2 py-0.5 rounded-full" style={{ background: def.color, color: '#fff' }}>×{n}</span>
                    <span className="text-[10px]" style={{ color: 'rgba(225,205,190,0.7)' }}>última: {fmtWeek(stats.last.get(def.id)!)}</span>
                  </>
                ) : (
                  <span className="text-[10px] leading-snug" style={{ color: 'rgba(225,205,190,0.5)' }}>{def.desc}</span>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Histórico */}
      <div className="space-y-2">
        <div className="text-[11px] font-black uppercase tracking-wider" style={{ color: 'rgba(245,208,107,0.95)' }}>
          📜 Histórico de títulos
        </div>
        {data.history.length === 0 ? (
          <div className="text-[12px]" style={{ color: 'rgba(225,205,190,0.7)' }}>
            Nenhum título fechado{SEASON_MONDAY ? ' nesta temporada' : ''} ainda. Os títulos da semana em disputa são entregues no domingo à noite.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
            {data.history.map(w => (
              <div key={w.monday} className="flex items-start gap-3 rounded-lg px-3 py-2" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div className="shrink-0 w-[92px] text-[11px] font-bold tabular-nums pt-1" style={{ color: 'rgba(225,205,190,0.8)' }}>
                  {fmtWeek(w.monday)}
                </div>
                <div className="flex flex-wrap gap-1.5 min-w-0">
                  {w.titles.map(t => <TitleChip key={t.def.id} t={t} />)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function TrophiesAndTitles() {
  const userId = useStore(s => s.userId)
  const { data, error } = useTitleHistory(userId)

  return (
    <section
      className="aka-stripe relative overflow-hidden rounded-card p-5 sm:p-6 space-y-4"
      style={{
        background: 'linear-gradient(160deg, #1d1215, #120c0e 60%, #1a1012)',
        border: '1px solid rgba(212,160,23,0.35)',
        boxShadow: '0 0 40px -10px rgba(212,160,23,0.25)',
      }}
    >
      <div className="flex items-center gap-3">
        <div
          className="recap-trophy w-12 h-12 rounded-2xl flex items-center justify-center text-[26px] select-none shrink-0"
          style={{ background: 'radial-gradient(circle, rgba(245,208,107,0.35), rgba(212,160,23,0.08))', border: '1px solid rgba(212,160,23,0.35)' }}
          aria-hidden="true"
        >
          🏆
        </div>
        <div>
          <h2 className="recap-shimmer text-[22px] font-black leading-tight">Troféus e Títulos</h2>
          <div className="text-[12px]" style={{ color: 'rgba(225,205,190,0.75)' }}>
            {SEASON_MONDAY
              ? `Os títulos semanais que você conquistou na ${CURRENT_SEASON.label}`
              : 'Os títulos semanais que você já conquistou no Ranking'}
          </div>
        </div>
      </div>

      {error && (
        <div className="text-[12px] rounded-lg px-3 py-2" style={{ color: 'rgba(240,160,130,0.95)', background: 'rgba(192,57,43,0.12)', border: '1px solid rgba(192,57,43,0.35)' }}>
          Não foi possível carregar os títulos agora. Tente recarregar a página.
        </div>
      )}
      {!error && !data && (
        <div className="text-[12px] py-6 text-center" style={{ color: 'rgba(225,205,190,0.7)' }}>Carregando troféus…</div>
      )}
      {data && <TrophyCase data={data} />}
    </section>
  )
}

export function Conquistas() {
  return (
    <div className="space-y-6">
      <div>
        <div className="text-[22px] font-black text-text tracking-tight">Conquistas</div>
        <div className="text-[12px] text-muted mt-0.5">Seus troféus, títulos e conquistas</div>
      </div>

      <TrophiesAndTitles />

      <section className="space-y-3">
        <div>
          <div className="text-[16px] font-black text-text">🏅 Conquistas</div>
          <div className="text-[12px] text-muted">
            Tudo o que dá para desbloquear{CURRENT_SEASON.start ? ` · ${CURRENT_SEASON.label}` : ''}
          </div>
        </div>
        <SeasonScope>
          <AchievementGallery />
        </SeasonScope>
      </section>
    </div>
  )
}
