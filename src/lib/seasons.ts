// Temporadas do Mapa de Frentes.
// Cada temporada conta apenas as sessões com date >= start e < start da próxima.
// Nada é apagado: as temporadas antigas continuam consultáveis pelo seletor.
// Para abrir uma nova temporada, basta adicionar um item no fim da lista.

export interface Season {
  id:    number
  label: string
  start: string | null   // 'YYYY-MM-DD' (inclusive); null = desde sempre
}

export const SEASONS: Season[] = [
  { id: 1, label: 'Temporada 1', start: null         },
  { id: 2, label: 'Temporada 2', start: '2026-11-24' },   // BACEN
  { id: 3, label: 'Temporada 3', start: '2026-12-07' },   // SEFAZ DF
]

export const CURRENT_SEASON = SEASONS[SEASONS.length - 1]

export function seasonRange(season: Season): { start: string | null; end: string | null } {
  const idx  = SEASONS.findIndex(s => s.id === season.id)
  const next = SEASONS[idx + 1]
  return { start: season.start, end: next?.start ?? null }   // end exclusivo
}

export function inSeason(date: string, range: { start: string | null; end: string | null }): boolean {
  if (range.start && date <  range.start) return false
  if (range.end   && date >= range.end)   return false
  return true
}
