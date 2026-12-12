import { useEffect, useState } from 'react'
import { useStore } from '@/store'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { ConcursoBadge, useConcursos } from '@/components/ranking/ConcursoBadge'
import { CURRENT_SEASON } from '@/lib/seasons'

const MEDAL: Record<number, { icon: string; color: string }> = {
  0: { icon: '🥇', color: '#d4a017' },
  1: { icon: '🥈', color: '#94a3b8' },
  2: { icon: '🥉', color: '#b45309' },
}

function initials(name: string): string {
  return name.slice(0, 2).toUpperCase()
}

// ── Ranking de Usuários ───────────────────────────────────────────────────────

interface SidebarRankEntry {
  user_id:         string
  display_name:    string
  avatar_url:      string | null
  total_questions: number
  total_correct:   number
  accuracy:        number
}

function UserRanking() {
  const userId  = useStore(s => s.userId)
  const navigate = useNavigate()
  const [entries, setEntries] = useState<SidebarRankEntry[]>([])
  const concursos = useConcursos(userId)

  useEffect(() => {
    // Só a temporada atual (não o acumulado geral).
    const req = CURRENT_SEASON.start
      ? supabase.rpc('get_ranking_since', { p_since: CURRENT_SEASON.start })
      : supabase.rpc('get_ranking')
    req.then(({ data }) => {
      if (data) setEntries(
        (data as SidebarRankEntry[])
          .filter(u => u.total_questions > 0)
          .sort((a, b) => b.total_questions - a.total_questions),
      )
    })
  }, [userId])

  if (entries.length === 0) return null

  const maxPts = Math.max(...entries.map(u => u.total_questions), 1)

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-black uppercase tracking-widest text-muted">Ranking</span>
        <span className="text-[9px] text-dim">questões · {CURRENT_SEASON.label}</span>
      </div>

      {entries.map((u, i) => {
        const isMe   = u.user_id === userId
        const medal  = MEDAL[i]
        const barPct = Math.round((u.total_questions / maxPts) * 100)

        return (
          <div
            key={u.user_id}
            onClick={() => navigate(`/perfil/${u.user_id}`)}
            title="Ver perfil"
            className="rounded-md px-2.5 py-2 transition-colors cursor-pointer hover:bg-surface2"
            style={{
              background: isMe ? 'rgba(200,32,47,0.08)' : undefined,
              border:     isMe ? '1px solid rgba(200,32,47,0.35)' : '1px solid rgba(255,255,255,0.06)',
            }}
          >
            <div className="flex items-center gap-2 mb-1.5">
              <span className="shrink-0 text-[12px] leading-none w-4 text-center">
                {medal ? medal.icon : (
                  <span className="text-[9px] font-black text-dim tabular-nums">{i + 1}</span>
                )}
              </span>

              <div
                className="relative w-6 h-6 rounded-full shrink-0 overflow-hidden flex items-center justify-center text-[9px] font-black"
                style={{
                  background: isMe ? 'rgba(200,32,47,0.3)' : 'rgba(212,160,23,0.2)',
                  color:      isMe ? '#c8202f' : '#d4a017',
                  border:     `1px solid ${isMe ? '#c8202f55' : '#d4a01755'}`,
                }}
              >
                {initials(u.display_name)}
                {u.avatar_url && (
                  <img src={u.avatar_url} alt={u.display_name} className="absolute inset-0 w-full h-full object-cover" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div
                  className="text-[11px] font-bold leading-tight truncate"
                  style={{ color: isMe ? '#c8202f' : undefined }}
                >
                  {u.display_name}
                  {isMe && <span className="text-[8px] text-muted font-normal ml-1">você</span>}
                </div>
                <ConcursoBadge name={concursos.get(u.user_id)} small />
              </div>

              <span
                className="text-[11px] font-black tabular-nums shrink-0"
                style={{ color: isMe ? '#c8202f' : '#d4a017' }}
              >
                {u.total_questions.toLocaleString('pt-BR')}
              </span>
            </div>

            <div className="h-1 bg-surface3 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width:      `${barPct}%`,
                  background: isMe ? '#c8202f' : '#d4a017',
                }}
              />
            </div>

            {u.total_questions > 0 && (
              <div className="text-[9px] text-muted mt-0.5">
                {u.total_questions.toLocaleString('pt-BR')} questões
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

// ── Root ──────────────────────────────────────────────────────────────────────

// Lateral direita: só o ranking de usuários da temporada.
export function RankingSidebar() {
  return <UserRanking />
}
