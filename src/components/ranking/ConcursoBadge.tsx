import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

// Concurso que cada usuário estuda (coluna user_profiles.concurso), mostrado ao
// lado do nome no ranking. Cores fixas para os concursos conhecidos.
const STYLES: Record<string, string> = {
  SEEDF: '#2e9e5b',
  SEFAZ: '#2f7bd6',
  METRO: '#e07a1f',
  BACEN: '#8a6d3b',
  TJDFT: '#9b4dca',
  COFEN: '#c0392b',
  CONFEF: '#0e9c8f',
}

function colorFor(name: string): string {
  const key = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
  const hit = Object.keys(STYLES).find(k => key.includes(k))
  return hit ? STYLES[hit] : '#7a8394'
}

export function ConcursoBadge({ name, small = false }: { name?: string | null; small?: boolean }) {
  if (!name) return null
  const c = colorFor(name)
  return (
    <span
      className={`inline-flex items-center rounded font-black uppercase tracking-wide whitespace-nowrap shrink-0 ${
        small ? 'text-[8px] px-1 py-px' : 'text-[10px] px-1.5 py-0.5'
      }`}
      style={{ color: c, background: `${c}1a`, border: `1px solid ${c}55` }}
      title={`Estuda para: ${name}`}
    >
      {name}
    </span>
  )
}

/** user_id → concurso. Vazio enquanto a coluna não existir no banco. */
export function useConcursos(reloadKey?: unknown): Map<string, string> {
  const [map, setMap] = useState<Map<string, string>>(new Map())
  useEffect(() => {
    supabase.from('user_profiles').select('user_id, concurso').then(({ data, error }) => {
      if (error || !data) return
      setMap(new Map(
        (data as { user_id: string; concurso: string | null }[])
          .filter(r => r.concurso?.trim())
          .map(r => [r.user_id, r.concurso!.trim()]),
      ))
    })
  }, [reloadKey])
  return map
}
