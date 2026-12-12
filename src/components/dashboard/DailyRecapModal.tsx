import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useStore } from '@/store'
import { localDate } from '@/lib/utils'
import { SeasonScope } from '@/lib/seasonScope'
import { useDailyRecap, type DailyRecap } from '@/hooks/useDailyRecap'
import { RARITY_STYLES } from '@/hooks/useAchievements'
import { RowFire, ON_FIRE_MIN } from '@/components/ui/OnFire'

// Modal de abertura do dia: mostra o que a pessoa conquistou ontem.
// Aparece uma vez por dia (primeiro acesso do dia, seja login ou recarga).

const SEEN_KEY = (userId: string) => `studybi:recap-seen:${userId}`

const GOLD   = 'rgba(245,208,107,0.95)'
const GOLD_D = 'rgba(212,160,23,0.35)'
const TEXT   = 'rgba(238,228,208,0.95)'
const MUTED  = 'rgba(165,150,125,0.90)'

function fmtDay(date: string) {
  const d = new Date(date + 'T12:00:00')
  const wd = d.toLocaleDateString('pt-BR', { weekday: 'long' })
  return `${wd}, ${date.slice(8, 10)}/${date.slice(5, 7)}`
}

/** Sequência longa: mesmo critério do bloco em chamas do Ranking. */
const isOnFire = (r: DailyRecap) => r.streak >= ON_FIRE_MIN

function headline(r: DailyRecap): string {
  if (r.rankUp)                    return `Promoção! Você agora é ${r.rankUp.to.name}.`
  if (r.isStreakRecord)            return `Novo recorde: ${r.streak} dias seguidos!`
  if (isOnFire(r))                 return `${r.streak} dias seguidos. Você está imparável!`
  if (r.newAchievements.length)    return 'Ontem foi dia de conquista.'
  if (r.eliteDay)                  return 'Dia de elite. Precisão de atirador.'
  if (r.goalMet)                   return 'Meta do dia batida. Missão cumprida.'
  if (r.avgQ && r.questions > r.avgQ) return 'Você foi além da sua média.'
  return 'Mais um tijolo na sua aprovação.'
}

function Delta({ value, suffix = '' }: { value: number; suffix?: string }) {
  if (value === 0) return <span style={{ color: MUTED }}>= média</span>
  const up = value > 0
  return (
    <span style={{ color: up ? 'rgba(120,210,140,0.95)' : 'rgba(240,140,110,0.95)' }}>
      {up ? '▲' : '▼'} {Math.abs(value)}{suffix}
    </span>
  )
}

function Stat({ icon, label, value, sub }: { icon: string; label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="rounded-lg px-3 py-2.5 min-w-0" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
      <div className="text-[11px] font-semibold" style={{ color: MUTED }}>{icon} {label}</div>
      <div className="text-[22px] font-black tabular-nums leading-tight mt-0.5" style={{ color: TEXT }}>{value}</div>
      {sub && <div className="text-[11px] font-semibold mt-0.5 leading-snug">{sub}</div>}
    </div>
  )
}

function Section({ title, children, i = 2 }: { title: string; children: ReactNode; i?: number }) {
  return (
    <div className="space-y-2" style={enter(i)}>
      <div className="text-[11px] font-black uppercase tracking-wider" style={{ color: GOLD }}>{title}</div>
      {children}
    </div>
  )
}

function Pill({ children, color, bg, border }: { children: ReactNode; color: string; bg: string; border: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-[12px] font-bold px-2.5 py-1 rounded-full" style={{ color, background: bg, border: `1px solid ${border}` }}>
      {children}
    </span>
  )
}

// ── Animações de comemoração ─────────────────────────────────────────────────

const reduceMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Chuva de confete dourado em canvas — dispara uma vez ao abrir. */
function Confetti({ big, fire = false }: { big: boolean; fire?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (reduceMotion()) return
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const dpr = window.devicePixelRatio || 1
    const resize = () => {
      canvas.width  = window.innerWidth * dpr
      canvas.height = window.innerHeight * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const colors = fire
      ? ['#ff3d00', '#ff6a1f', '#ff8a1f', '#ffb02e', '#ffd25a', '#fff1c4', '#d62800']
      : ['#f5d06b', '#d4a017', '#ffe88c', '#7c3aed', '#4ade80', '#ff9060', '#ffffff']
    const W = window.innerWidth, H = window.innerHeight
    const count = big ? 180 : 110
    type P = { x: number; y: number; vx: number; vy: number; r: number; rot: number; vr: number; c: string; shape: 0 | 1 | 2; life: number }
    const parts: P[] = []
    // Dois canhões nas laterais + uma chuva do topo
    for (let i = 0; i < count; i++) {
      const side = i % 3
      const fromLeft = side === 0, fromRight = side === 1
      parts.push({
        x: fromLeft ? 0 : fromRight ? W : Math.random() * W,
        y: side === 2 ? -20 - Math.random() * H * 0.4 : H * 0.65,
        vx: fromLeft ? 4 + Math.random() * 9 : fromRight ? -(4 + Math.random() * 9) : (Math.random() - 0.5) * 2,
        vy: side === 2 ? 2 + Math.random() * 3 : -(9 + Math.random() * 9),
        r: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        c: colors[Math.floor(Math.random() * colors.length)],
        shape: (Math.floor(Math.random() * 3)) as 0 | 1 | 2,
        life: 0,
      })
    }

    let raf = 0
    const start = performance.now()
    const DURATION = 4200
    const tick = (now: number) => {
      const t = now - start
      ctx.clearRect(0, 0, W, H)
      const fade = t > DURATION - 900 ? Math.max(0, (DURATION - t) / 900) : 1
      for (const p of parts) {
        p.vy += 0.22          // gravidade
        p.vx *= 0.985         // arrasto
        p.vy = Math.min(p.vy, 5.5)
        p.x += p.vx + Math.sin((t + p.r * 100) / 300) * 0.6
        p.y += p.vy
        p.rot += p.vr
        ctx.save()
        ctx.globalAlpha = fade
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.fillStyle = p.c
        if (p.shape === 0) ctx.fillRect(-p.r, -p.r * 0.4, p.r * 2, p.r * 0.8)
        else if (p.shape === 1) { ctx.beginPath(); ctx.arc(0, 0, p.r * 0.55, 0, Math.PI * 2); ctx.fill() }
        else { // estrelinha
          ctx.beginPath()
          for (let k = 0; k < 5; k++) {
            const a = (k * 4 * Math.PI) / 5 - Math.PI / 2
            ctx.lineTo(Math.cos(a) * p.r * 0.8, Math.sin(a) * p.r * 0.8)
          }
          ctx.closePath(); ctx.fill()
        }
        ctx.restore()
      }
      if (t < DURATION) raf = requestAnimationFrame(tick)
      else ctx.clearRect(0, 0, W, H)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize) }
  }, [big, fire])

  return <canvas ref={ref} className="fixed inset-0 w-full h-full pointer-events-none" style={{ zIndex: 9001 }} aria-hidden="true" />
}

/** Número que conta de 0 até o valor. */
function CountUp({ to, delay = 0, duration = 1100 }: { to: number; delay?: number; duration?: number }) {
  const [val, setVal] = useState(reduceMotion() ? to : 0)
  useEffect(() => {
    if (reduceMotion()) { setVal(to); return }
    let raf = 0
    const t0 = performance.now() + delay
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / duration))
      const eased = 1 - Math.pow(1 - k, 3)
      setVal(Math.round(to * eased))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, delay, duration])
  return <>{val}</>
}

/** Entrada em sequência (sobe e aparece). */
const enter = (i: number) => ({ animation: `manifesto-in 0.5s ease-out ${0.25 + i * 0.12}s both` })

function heroIcon(r: DailyRecap): string {
  if (r.rankUp)                 return r.rankUp.to.avatar
  if (r.isStreakRecord || isOnFire(r)) return '🔥'
  if (r.newAchievements.length) return '🏆'
  if (r.eliteDay)               return '⭐'
  if (r.goalMet)                return '🎯'
  return '💪'
}

function RecapContent({ r, onClose }: { r: DailyRecap; onClose: () => void }) {
  const qDelta   = r.avgQ != null ? r.questions - r.avgQ : null
  const accDelta = r.accBefore != null ? r.acc - r.accBefore : null
  const onFire   = isOnFire(r)

  return (
    <div
      className={`relative isolate w-full max-w-lg my-auto rounded-2xl overflow-hidden shadow-2xl ${onFire ? 'row-on-fire' : ''}`}
      style={{
        background: 'linear-gradient(160deg, #1f1c30, #17151f)',
        border: `1px solid ${GOLD_D}`,
        boxShadow: '0 0 40px rgba(212,160,23,0.18)',
        animation: 'rpBoxIn 0.35s ease-out',
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="recap-title"
    >
      {/* Imparável: o mesmo fogo do Ranking subindo pela base do modal */}
      {onFire && (
        <div className="absolute inset-x-0 bottom-0 h-64 -z-10 pointer-events-none" aria-hidden="true">
          <RowFire className="" />
        </div>
      )}
      {/* Cabeçalho */}
      <div className="px-5 pt-5 pb-4" style={{ background: 'linear-gradient(135deg, rgba(212,160,23,0.18), transparent 70%)' }}>
        <div className="flex items-start justify-between gap-3">
          <div
            className="recap-trophy shrink-0 w-14 h-14 rounded-2xl flex items-center justify-center text-[30px] leading-none select-none"
            style={onFire
              ? { background: 'radial-gradient(circle, rgba(255,150,40,0.45), rgba(214,40,0,0.12))', border: '1px solid rgba(255,120,30,0.6)', boxShadow: '0 0 22px rgba(255,100,20,0.55)' }
              : { background: 'radial-gradient(circle, rgba(245,208,107,0.35), rgba(212,160,23,0.08))', border: `1px solid ${GOLD_D}` }}
            aria-hidden="true"
          >
            {heroIcon(r)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: MUTED }}>
              Relatório de ontem · {fmtDay(r.date)}
            </div>
            <h2 id="recap-title" className="recap-shimmer text-[20px] font-black leading-snug mt-1">
              {headline(r)}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-[14px] opacity-60 hover:opacity-100 transition-opacity"
            style={{ color: TEXT, background: 'rgba(255,255,255,0.06)' }}
          >
            ✕
          </button>
        </div>

        {(r.rankUp || r.isStreakRecord || onFire || r.eliteDay || r.goalMet) && (
          <div className="flex flex-wrap gap-1.5 mt-3" style={enter(0)}>
            {onFire && (
              <span className="onfire-chip inline-flex items-center gap-1 text-[12px] font-black px-2.5 py-1 rounded-full">
                🔥 Imparável · {r.streak} dias
              </span>
            )}
            {r.rankUp && (
              <Pill color={r.rankUp.to.color} bg="rgba(255,255,255,0.06)" border={r.rankUp.to.color}>
                {r.rankUp.to.avatar} {r.rankUp.from.name} → {r.rankUp.to.name}
              </Pill>
            )}
            {r.isStreakRecord && <Pill color={GOLD} bg="rgba(212,160,23,0.14)" border={GOLD_D}>🏆 Recorde de sequência</Pill>}
            {r.eliteDay && <Pill color="rgba(200,170,255,0.95)" bg="rgba(124,58,237,0.14)" border="rgba(124,58,237,0.40)">⭐ Dia de elite</Pill>}
            {r.goalMet && <Pill color="rgba(120,210,140,0.95)" bg="rgba(74,124,89,0.16)" border="rgba(74,124,89,0.45)">✓ Meta diária</Pill>}
          </div>
        )}
      </div>

      <div className="px-5 pb-5 space-y-5">
        {/* Números do dia */}
        <div className="grid grid-cols-2 gap-2" style={enter(1)}>
          <Stat
            icon="💣" label="Questões" value={<CountUp to={r.questions} delay={350} />}
            sub={qDelta != null ? <><Delta value={qDelta} /> <span style={{ color: MUTED }}>vs média da semana</span></> : <span style={{ color: MUTED }}>{r.sessions} sessão(ões)</span>}
          />
          <Stat
            icon="🎯" label="Acerto" value={<><CountUp to={r.acc} delay={450} />%</>}
            sub={accDelta != null ? <><Delta value={accDelta} suffix=" pts" /> <span style={{ color: MUTED }}>vs sua taxa geral</span></> : <span style={{ color: MUTED }}>{r.correct} certas</span>}
          />
          <Stat
            icon="🔥" label="Sequência" value={<><CountUp to={r.streak} delay={550} duration={800} /> dia{r.streak !== 1 ? 's' : ''}</>}
            sub={onFire
              ? <span style={{ color: 'rgba(255,170,80,0.95)' }}>{r.isStreakRecord ? 'Recorde, e pegando fogo!' : 'Pegando fogo! Não deixe apagar'}</span>
              : <span style={{ color: MUTED }}>{r.isStreakRecord ? 'Seu melhor resultado!' : 'Estude hoje para manter'}</span>}
          />
          <Stat
            icon="📅" label="Meta diária" value={<><CountUp to={r.questions} delay={650} />/{r.dailyGoal}</>}
            sub={r.goalMet
              ? <span style={{ color: 'rgba(120,210,140,0.95)' }}>Cumprida ✓</span>
              : <span style={{ color: MUTED }}>Faltaram {Math.max(0, r.dailyGoal - r.questions)}</span>}
          />
        </div>

        {onFire && (
          <div
            className="rounded-xl px-4 py-3 flex items-center gap-3"
            style={{ background: 'linear-gradient(135deg, rgba(214,40,0,0.22), rgba(255,140,40,0.10))', border: '1px solid rgba(255,120,30,0.5)', ...enter(2) }}
          >
            <span className="text-[30px] leading-none shrink-0 select-none" style={{ filter: 'drop-shadow(0 0 10px rgba(255,110,20,0.8))' }} aria-hidden="true">🔥</span>
            <div className="min-w-0">
              <div className="text-[14px] font-black leading-snug" style={{ color: 'rgba(255,214,150,0.98)' }}>
                Modo turbinado: {r.streak} dias seguidos!
              </div>
              <div className="text-[11px] leading-snug mt-0.5" style={{ color: 'rgba(240,200,160,0.85)' }}>
                Parabéns pela constância. No Ranking, seu bloco está pegando fogo. Estude hoje para manter a chama acesa.
              </div>
            </div>
          </div>
        )}

        {r.newAchievements.length > 0 && (
          <Section i={2} title={`🏅 Conquistas desbloqueadas (${r.newAchievements.length})`}>
            <div className="space-y-1.5">
              {r.newAchievements.map((a, idx) => {
                const st = RARITY_STYLES[a.rarity]
                return (
                  <div key={a.id} className="flex items-center gap-3 rounded-lg px-3 py-2" style={{ background: st.bg, border: `1px solid ${st.border}`, boxShadow: `0 0 14px ${st.bg}`, animation: `recap-badge-in 0.55s cubic-bezier(.2,1.4,.4,1) ${0.6 + idx * 0.15}s both` }}>
                    <span className="text-[22px] leading-none shrink-0">{a.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-black leading-snug break-words" style={{ color: TEXT }}>{a.label}</div>
                      <div className="text-[11px] leading-snug break-words" style={{ color: MUTED }}>{a.desc}</div>
                    </div>
                    <span className="text-[10px] font-black uppercase shrink-0" style={{ color: st.color }}>{st.label}</span>
                  </div>
                )
              })}
            </div>
          </Section>
        )}

        {r.medalChanges.length > 0 && (
          <Section i={3} title="🎖️ Medalhas por matéria">
            <div className="space-y-1.5">
              {r.medalChanges.map(m => (
                <div key={m.mat} className="flex items-center gap-3 rounded-lg px-3 py-2" style={{ background: m.medal.bg, border: `1px solid ${m.medal.border}` }}>
                  <span className="text-[20px] leading-none shrink-0" style={{ color: m.medal.color }}>{m.medal.icon}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold leading-snug break-words" style={{ color: TEXT }}>{m.mat}</div>
                    <div className="text-[11px]" style={{ color: m.medal.color }}>
                      {m.upgraded ? 'Subiu para ' : 'Ganhou '}{m.medal.label}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Section>
        )}

        {r.improved.length > 0 && (
          <Section i={4} title="📈 Matérias que evoluíram">
            <div className="space-y-1.5">
              {r.improved.map(m => (
                <div key={m.mat} className="flex items-center justify-between gap-3 rounded-lg px-3 py-2" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold leading-snug break-words" style={{ color: TEXT }}>{m.mat}</div>
                    <div className="text-[11px]" style={{ color: MUTED }}>{m.qYesterday} questões ontem · {m.accYesterday}% de acerto</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[13px] font-black tabular-nums" style={{ color: TEXT }}>{m.taxaBefore}% → {m.taxaAfter}%</div>
                    <div className="text-[11px] font-bold" style={{ color: 'rgba(120,210,140,0.95)' }}>▲ {m.delta} pts</div>
                  </div>
                </div>
              ))}
            </div>
          </Section>
        )}

        {r.improved.length === 0 && r.topMats.length > 0 && (
          <Section i={4} title={`🗺️ Frentes atacadas (${r.matsCount})`}>
            <div className="flex flex-wrap gap-1.5">
              {r.topMats.map(m => (
                <Pill key={m.mat} color={TEXT} bg="rgba(255,255,255,0.05)" border="rgba(255,255,255,0.12)">
                  {m.mat} <span style={{ color: MUTED }}>· {m.qYesterday}q · {m.accYesterday}%</span>
                </Pill>
              ))}
            </div>
          </Section>
        )}

        {/* Progresso da temporada */}
        {r.bigGoal > 0 && (
          <div className="space-y-1.5" style={enter(5)}>
            <div className="flex items-baseline justify-between gap-2 text-[12px] font-semibold">
              <span style={{ color: MUTED }}>Rumo à meta da temporada</span>
              <span className="tabular-nums" style={{ color: TEXT }}>{r.seasonTotal.toLocaleString('pt-BR')} / {r.bigGoal.toLocaleString('pt-BR')}</span>
            </div>
            <div className="h-2.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.07)' }}>
              <div className="h-full rounded-full" style={{ width: `${r.goalPct}%`, background: 'linear-gradient(90deg, #d4a017, #f5d06b)', transformOrigin: 'left', animation: 'recap-bar 1.2s cubic-bezier(.2,.8,.2,1) 0.9s both' }} />
            </div>
          </div>
        )}

        <button
          onClick={onClose}
          autoFocus
          className="w-full py-3 rounded-xl text-[14px] font-black transition-all hover:brightness-110 active:scale-[0.99]"
          style={{ background: 'linear-gradient(135deg, #d4a017, #f5d06b)', color: 'rgba(28,16,4,0.95)', ...enter(6) }}
        >
          Bora pra hoje ⚔️
        </button>
      </div>
    </div>
  )
}

function DailyRecapInner() {
  const userId = useStore(s => s.userId)
  const recap  = useDailyRecap()
  const today  = localDate()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!userId) return
    const seen = localStorage.getItem(SEEN_KEY(userId))
    if (seen === today) return
    // Marca como visto mesmo sem resumo: não reabre durante o dia
    localStorage.setItem(SEEN_KEY(userId), today)
    if (recap) setOpen(true)
    // Só decide uma vez por carregamento
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!open || !recap) return null

  return (
    <div
      className="fixed inset-0 z-[9000] flex items-start sm:items-center justify-center p-3 sm:p-4 overflow-y-auto"
      style={{ background: 'rgba(13,11,20,0.82)', backdropFilter: 'blur(8px)', animation: 'rpFadeIn 0.25s ease-out' }}
      onClick={e => { if (e.target === e.currentTarget) setOpen(false) }}
    >
      <Confetti
        big={!!(recap.rankUp || recap.isStreakRecord || recap.newAchievements.length || isOnFire(recap))}
        fire={isOnFire(recap)}
      />
      <RecapContent r={recap} onClose={() => setOpen(false)} />
    </div>
  )
}

/** Resumo do dia anterior, no escopo da temporada atual. */
export function DailyRecapModal() {
  return (
    <SeasonScope>
      <DailyRecapInner />
    </SeasonScope>
  )
}
