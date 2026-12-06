import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useStore } from '@/store'
import { CURRENT_SEASON, seasonRange, inSeason } from './seasons'

// Escopo de temporada: componentes dentro de <SeasonScope> enxergam só as
// sessões da temporada; fora dele (Análise, Histórico, Patentes…) tudo continua
// desde sempre. Nada é apagado — é só um filtro de leitura.

type Range = { start: string | null; end: string | null }

// Estável no módulo: evita recalcular os filtros a cada render.
export const CURRENT_SEASON_RANGE: Range = seasonRange(CURRENT_SEASON)

const ScopeCtx = createContext<Range | null>(null)

export function SeasonScope({ range = CURRENT_SEASON_RANGE, children }: { range?: Range; children: ReactNode }) {
  return <ScopeCtx.Provider value={range}>{children}</ScopeCtx.Provider>
}

export function useSeasonRange(): Range | null {
  return useContext(ScopeCtx)
}

export function useScopedSessionStats() {
  const all   = useStore(s => s.sessionStats)
  const range = useContext(ScopeCtx)
  return useMemo(() => (range ? all.filter(s => inSeason(s.date, range)) : all), [all, range])
}

export function useScopedSessions() {
  const all   = useStore(s => s.sessions)
  const range = useContext(ScopeCtx)
  return useMemo(() => (range ? all.filter(s => inSeason(s.date, range)) : all), [all, range])
}
