import { useMemo, useState } from 'react'
import { useStore } from '@/store'
import { computeCoverage, CONSOLIDADO_MIN, type AreaCoverage, type TopicState } from '@/lib/editalCoverage'

// Cores com significado: verde = consolidado, âmbar = iniciado, neutro = falta.
const STATE: Record<TopicState, { label: string; color: string }> = {
  consolidado: { label: 'Consolidado',  color: '#3f8a5c' },
  iniciado:    { label: 'Iniciado',     color: '#d4a017' },
  nao:         { label: 'Não iniciado', color: 'rgb(var(--color-surface3))' },
}

/** Barra empilhada: consolidado | iniciado | não iniciado. */
function StackBar({ c, i, total, h = 'h-2.5' }: { c: number; i: number; total: number; h?: string }) {
  const pc = total ? (c / total) * 100 : 0
  const pi = total ? (i / total) * 100 : 0
  return (
    <div className={`${h} w-full rounded-full overflow-hidden flex`} style={{ background: STATE.nao.color }}>
      <div style={{ width: `${pc}%`, background: STATE.consolidado.color }} />
      <div style={{ width: `${pi}%`, background: STATE.iniciado.color }} />
    </div>
  )
}

function AreaRow({ a, open, onToggle }: { a: AreaCoverage; open: boolean; onToggle: () => void }) {
  const total   = a.topics.length
  const studied = a.consolidado + a.iniciado
  const missing = a.topics.filter(t => t.state === 'nao')
  const started = a.topics.filter(t => t.state === 'iniciado').sort((x, y) => y.questions - x.questions)

  return (
    <div className="border-b border-border/50 last:border-0">
      <button
        onClick={onToggle}
        className="w-full grid grid-cols-[minmax(0,15rem)_minmax(60px,1fr)_3.25rem_12px] items-center gap-3 px-1 py-2.5 text-left hover:bg-surface2/60 rounded transition-colors"
        aria-expanded={open}
      >
        <span className="text-[13px] font-semibold text-text truncate" title={a.area}>{a.area}</span>
        <StackBar c={a.consolidado} i={a.iniciado} total={total} h="h-2" />
        <span className="text-[12px] tabular-nums text-muted whitespace-nowrap text-right">
          <strong className="text-text">{studied}</strong>/{total}
        </span>
        <span className="text-[10px] text-dim select-none">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="px-1 pb-3 space-y-2.5">
          {missing.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted">Falta começar ({missing.length})</div>
              <div className="flex flex-wrap gap-1.5">
                {missing.map(t => (
                  <span key={`${t.disc}|${t.mat}`} className="text-[11px] px-2 py-0.5 rounded-full border border-border bg-surface2 text-muted" title={t.disc}>
                    {t.mat}
                  </span>
                ))}
              </div>
            </div>
          )}
          {started.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Iniciado, ainda sem {CONSOLIDADO_MIN} questões ({started.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {started.map(t => (
                  <span key={`${t.disc}|${t.mat}`} className="text-[11px] px-2 py-0.5 rounded-full border" title={t.disc}
                    style={{ color: '#a77a07', borderColor: 'rgba(212,160,23,0.45)', background: 'rgba(212,160,23,0.08)' }}>
                    {t.mat} <span className="opacity-70 tabular-nums">· {t.questions}q</span>
                  </span>
                ))}
              </div>
            </div>
          )}
          {missing.length === 0 && started.length === 0 && (
            <div className="text-[12px] font-semibold" style={{ color: STATE.consolidado.color }}>
              ✓ Todos os tópicos desta área estão consolidados.
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function EditalCoverage() {
  // Histórico completo (não só a temporada): estudo anterior do mesmo assunto conta
  const stats = useStore(s => s.sessionStats)
  const cov = useMemo(() => computeCoverage(stats), [stats])
  const [open, setOpen] = useState<string | null>(null)

  const studied = cov.consolidado + cov.iniciado
  const pct = cov.total ? Math.round((studied / cov.total) * 100) : 0

  return (
    <section className="bg-surface border border-border rounded-card p-4 sm:p-5 space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted">📜 Cobertura do edital · SEFAZ DF</div>
          <div className="text-[15px] text-text mt-1 leading-snug">
            Você já estudou <strong className="font-black">{studied}</strong> de <strong className="font-black">{cov.total}</strong> tópicos do edital.
            {cov.nao > 0 && <> Faltam <strong className="font-black">{cov.nao}</strong> para começar.</>}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[28px] font-black tabular-nums leading-none text-text">{pct}%</div>
          <div className="text-[10px] uppercase tracking-wider text-muted mt-0.5">do edital</div>
        </div>
      </div>

      <div className="space-y-2">
        <StackBar c={cov.consolidado} i={cov.iniciado} total={cov.total} />
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
          {(['consolidado', 'iniciado', 'nao'] as TopicState[]).map(s => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ background: STATE[s].color, border: s === 'nao' ? '1px solid rgb(var(--color-border))' : undefined }} />
              {STATE[s].label}{s === 'consolidado' ? ` (${CONSOLIDADO_MIN}+ questões)` : ''}:
              <strong className="text-text tabular-nums">{cov[s]}</strong>
            </span>
          ))}
        </div>
      </div>

      <div>
        {cov.areas.map(a => (
          <AreaRow key={a.area} a={a} open={open === a.area} onToggle={() => setOpen(o => (o === a.area ? null : a.area))} />
        ))}
      </div>

      <div className="text-[10px] text-dim">
        Conta todo o seu histórico de questões. Clique numa área para ver o que falta.
      </div>
    </section>
  )
}
