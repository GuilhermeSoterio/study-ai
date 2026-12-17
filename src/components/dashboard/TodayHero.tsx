import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '@/store'
import { useStats } from '@/hooks/useStats'
import { dueCount } from '@/lib/srs'
import { studyNow, STUDY_DAY_START_HOUR } from '@/lib/utils'
import { useMyReviewTime, formatDuration } from '@/lib/reviewTime'
import { CURRENT_EXT_VERSION, extState, useExtensionHealth } from '@/lib/extensionHealth'
import { useReactionsToday } from '@/lib/feed'

// Faixa "Hoje": o ponto focal do painel. Meta do dia, sequência e a próxima ação.

const QC_URL = 'https://www.qconcursos.com/questoes-de-concursos/questoes'

/** Tempo até o dia de estudo virar (4h da manhã seguinte). */
function useDayCountdown() {
  const [left, setLeft] = useState('')
  useEffect(() => {
    function tick() {
      const end = studyNow(); end.setHours(23, 59, 59, 999)
      end.setTime(end.getTime() + STUDY_DAY_START_HOUR * 3600000)
      const d = Math.max(0, end.getTime() - Date.now())
      const h = Math.floor(d / 3600000)
      const m = Math.floor((d % 3600000) / 60000)
      setLeft(h > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${m} min`)
    }
    tick()
    const id = setInterval(tick, 30000)
    return () => clearInterval(id)
  }, [])
  return left
}

function Ring({ pct, done }: { pct: number; done: boolean }) {
  const r = 26, circ = 2 * Math.PI * r
  return (
    <div className="relative w-[68px] h-[68px] shrink-0">
      <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="rgb(var(--color-surface3))" strokeWidth="6" />
        <circle
          cx="32" cy="32" r={r} fill="none" strokeWidth="6" strokeLinecap="round"
          stroke={done ? '#3f8a5c' : '#c8202f'}
          strokeDasharray={`${(Math.min(100, pct) / 100) * circ} ${circ}`}
          style={{ transition: 'stroke-dasharray .7s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-[14px] font-black tabular-nums text-text">
        {done ? '✓' : `${pct}%`}
      </div>
    </div>
  )
}

export function TodayHero() {
  const navigate  = useNavigate()
  const daily     = useStore(s => s.config.daily)
  const conceitos = useStore(s => s.conceitos)
  const { todayTotal, dailyPct, streak, bestStreak } = useStats()
  const left = useDayCountdown()
  const reviewTime = useMyReviewTime()   // null enquanto a tabela não existir
  const userId     = useStore(s => s.userId)
  const extHb      = useExtensionHealth(userId)
  const reactions  = useReactionsToday(userId)
  // Aviso só quando há algo a fazer: versão antiga (ou nenhum sinal ainda, que é
  // quem está numa versão sem o sinal) ou o último registro falhou.
  const extState_  = extHb === undefined ? null : extState(extHb)
  const extWarn    =
    extState_ === 'com_erro'      ? '❌ A extensão falhou ao registrar sua última questão. Veja como resolver →' :
    extState_ === 'desatualizada' || extHb === null
                                  ? `⚠️ Atualize a extensão (QConcursos e Gran) para a v${CURRENT_EXT_VERSION} →` :
    null

  const done    = daily > 0 && todayTotal >= daily
  const missing = Math.max(0, daily - todayTotal)
  const due     = dueCount(conceitos)

  return (
    <section className="aka-stripe relative overflow-hidden bg-surface border border-border rounded-card p-4 sm:p-5">
      <div className="flex flex-col md:flex-row md:items-center gap-4 md:gap-6">

        {/* Meta do dia */}
        <div className="flex items-center gap-4 flex-1 min-w-0">
          <Ring pct={dailyPct} done={done} />
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted">Hoje</div>
            <div className="text-[20px] font-black text-text leading-tight">
              {todayTotal} <span className="text-[14px] font-semibold text-muted">de {daily} questões</span>
            </div>
            <div className="text-[12px] mt-0.5" style={{ color: done ? '#3f8a5c' : 'rgb(var(--color-muted))' }}>
              {done
                ? 'Meta do dia cumprida ✓'
                : `Faltam ${missing} para a meta · o dia vira em ${left}`}
            </div>
          </div>
        </div>

        {/* Sequência */}
        <div className="flex items-center gap-3 md:px-6 md:border-x border-border">
          <span className="text-[26px] leading-none select-none" aria-hidden="true">🔥</span>
          <div>
            <div className="text-[20px] font-black text-text leading-tight tabular-nums">
              {streak} <span className="text-[14px] font-semibold text-muted">{streak === 1 ? 'dia seguido' : 'dias seguidos'}</span>
            </div>
            <div className="text-[12px] text-muted">Recorde: {bestStreak} {bestStreak === 1 ? 'dia' : 'dias'}</div>
          </div>
        </div>

        {/* Tempo revisando conceitos (timer da aba Revisar) */}
        {reviewTime && (
          <div className="flex items-center gap-3 md:pr-6 md:border-r border-border" title="Tempo ativo revisando conceitos">
            <span className="text-[26px] leading-none select-none" aria-hidden="true">⏱</span>
            <div>
              <div className="text-[20px] font-black text-text leading-tight tabular-nums">
                {formatDuration(reviewTime.today)} <span className="text-[14px] font-semibold text-muted">revisando</span>
              </div>
              <div className="text-[12px] text-muted">Na temporada: {formatDuration(reviewTime.season)}</div>
            </div>
          </div>
        )}

        {/* Próxima ação */}
        <div className="flex flex-col sm:flex-row md:flex-col lg:flex-row gap-2 md:w-auto">
          <a
            href={QC_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-sm bg-gradient-to-r from-primary2 to-primary text-white text-[14px] font-black whitespace-nowrap shadow-[0_8px_24px_-10px_rgba(200,32,47,0.8)] hover:brightness-110 transition"
            title="Abre o QConcursos; a extensão registra cada questão aqui"
          >
            Resolver questões ↗
          </a>
          {due > 0 && (
            <button
              onClick={() => navigate('/conceitos', { state: { tab: 'revisar' } })}
              className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-sm border border-primary/40 text-primary text-[13px] font-bold whitespace-nowrap hover:bg-primary/10 transition-colors"
            >
              Revisar {due} {due === 1 ? 'conceito' : 'conceitos'}
            </button>
          )}
        </div>
      </div>
      {reactions != null && reactions > 0 && (
        <button onClick={() => navigate('/grupo')}
          className="mt-3 w-full text-left text-[12px] font-bold px-3 py-2 rounded-sm border border-primary/35 bg-primary/10 text-text hover:bg-primary/15 transition-colors">
          🔥 Você recebeu {reactions} {reactions === 1 ? 'reação' : 'reações'} do grupo hoje. Ver no Grupo →
        </button>
      )}
      {extWarn && (
        <button onClick={() => navigate('/configuracao')}
          className="mt-3 w-full text-left text-[12px] font-bold px-3 py-2 rounded-sm border border-warning/40 bg-warning/10 text-warning hover:bg-warning/15 transition-colors">
          {extWarn}
        </button>
      )}
    </section>
  )
}
