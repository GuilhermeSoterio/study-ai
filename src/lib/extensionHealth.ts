import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import manifest from '../../extension/manifest.json'

// Saúde da extensão do QConcursos. A extensão (v1.12+) grava em
// extension_heartbeats a versão, quando foi vista numa página do QConcursos e
// o último registro ok / com erro (scripts/sql/extension-health.sql).

export const CURRENT_EXT_VERSION: string = manifest.version

/** Sem sinal há mais que isso = "sem sinal" (pode ser só falta de estudo). */
const STALE_DAYS = 3

export interface ExtHeartbeat {
  version:       string | null
  last_seen_at:  string | null
  last_ok_at:    string | null
  last_error_at: string | null
  last_error:    string | null
}

export type ExtState = 'ok' | 'desatualizada' | 'com_erro' | 'sem_sinal'

/** Compara versões "1.12" x "1.9" por partes numéricas. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

export function extState(h: ExtHeartbeat | null): ExtState {
  if (!h || !h.last_seen_at) return 'sem_sinal'
  if (h.version && compareVersions(h.version, CURRENT_EXT_VERSION) < 0) return 'desatualizada'
  if (h.last_error_at && (!h.last_ok_at || h.last_error_at > h.last_ok_at)) return 'com_erro'
  const days = (Date.now() - new Date(h.last_seen_at).getTime()) / 86_400_000
  return days > STALE_DAYS ? 'sem_sinal' : 'ok'
}

export const EXT_STATE_META: Record<ExtState, { color: string; icon: string; label: string }> = {
  ok:            { color: '#3f8a5c', icon: '✅', label: 'Funcionando' },
  desatualizada: { color: '#d4a017', icon: '⚠️', label: 'Desatualizada' },
  com_erro:      { color: '#c8202f', icon: '❌', label: 'Com erro' },
  sem_sinal:     { color: 'rgb(var(--color-dim))', icon: '📡', label: 'Sem sinal' },
}

/**
 * Linha do próprio usuário. `undefined` = carregando ou erro; `null` = sem linha
 * (extensão não instalada, deslogada, versão antiga, ou a tabela ainda não existe).
 */
export function useExtensionHealth(userId: string | null): ExtHeartbeat | null | undefined {
  const [row, setRow] = useState<ExtHeartbeat | null | undefined>(undefined)
  useEffect(() => {
    if (!userId) return
    let alive = true
    supabase.from('extension_heartbeats')
      .select('version, last_seen_at, last_ok_at, last_error_at, last_error')
      .eq('user_id', userId)
      .maybeSingle()
      // erro (ex.: tabela ainda não criada) fica como "carregando": não alarma ninguém
      .then(({ data, error }) => { if (alive && !error) setRow((data as ExtHeartbeat | null) ?? null) })
    return () => { alive = false }
  }, [userId])
  return row
}
