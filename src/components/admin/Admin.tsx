import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/store'
import { useIsAdmin, type AdminUserRow, type ActivityRow } from '@/lib/admin'
import { formatDuration } from '@/lib/reviewTime'
import { localDate, studyNow, STUDY_DAY_START_HOUR, timeAgo } from '@/lib/utils'
import { extState, EXT_STATE_META } from '@/lib/extensionHealth'
import { ConcursoBadge } from '@/components/ranking/ConcursoBadge'

// Painel do Administrador: quando cada usuário entrou, estudou questões e
// revisou conceitos. Dados vêm de funções admin_* (scripts/sql/admin.sql) que
// conferem no banco se quem pede é admin.

// ── Datas ─────────────────────────────────────────────────────────────────────

const ago = timeAgo

const fmtFull = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'nunca'

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** Dia de estudo (vira às 4h) de um instante. */
const studyDayOf = (iso: string) =>
  localDate(new Date(new Date(iso).getTime() - STUDY_DAY_START_HOUR * 3_600_000))

function dayTitle(day: string): string {
  const today = localDate()
  const y = studyNow(); y.setDate(y.getDate() - 1)
  if (day === today) return 'Hoje'
  if (day === localDate(y)) return 'Ontem'
  const [yy, mm, dd] = day.split('-').map(Number)
  return new Date(yy, mm - 1, dd).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })
}

/** Cor do "último acesso": verde hoje, amarelo até 3 dias, vermelho depois. */
function freshColor(iso: string | null): string {
  if (!iso) return 'rgb(var(--color-dim))'
  const h = (Date.now() - new Date(iso).getTime()) / 3_600_000
  return h < 24 ? '#3f8a5c' : h < 72 ? '#d4a017' : '#c8202f'
}

const lastAccess = (u: AdminUserRow) =>
  [u.last_seen_at, u.last_sign_in_at].filter(Boolean).sort().pop() ?? null

// ── Tela ──────────────────────────────────────────────────────────────────────

export function Admin() {
  const userId  = useStore(s => s.userId)
  const isAdmin = useIsAdmin(userId)
  const [checked, setChecked] = useState(false)
  const [users,   setUsers]   = useState<AdminUserRow[] | null>(null)
  const [error,   setError]   = useState<string | null>(null)
  const [openId,  setOpenId]  = useState<string | null>(null)

  useEffect(() => {
    const w = studyNow(); w.setDate(w.getDate() - 6)
    supabase.rpc('admin_users_overview', { p_today: localDate(), p_week_start: localDate(w) })
      .then(({ data, error }) => {
        setChecked(true)
        if (error) { setError(error.message); return }
        setUsers((data ?? []) as AdminUserRow[])
      })
  }, [])

  // Quem não é admin não fica na tela (o banco também recusa os dados)
  if (checked && error && !isAdmin) return <Navigate to="/dashboard" replace />

  const open = users?.find(u => u.user_id === openId) ?? null

  return (
    <div className="space-y-4 max-w-6xl">
      <div>
        <h1 className="text-[20px] font-black text-text">Administrador</h1>
        <p className="text-[12px] text-muted">Acesso, questões e revisões de cada usuário. Clique em alguém para ver o histórico.</p>
      </div>

      {error && (
        <div className="text-[12px] text-danger border border-danger/30 bg-danger/5 rounded-sm px-3 py-2">
          Não foi possível carregar: {error}. Confira se o SQL de scripts/sql/admin.sql foi aplicado no Supabase.
        </div>
      )}

      {!users && !error && <div className="text-[12px] text-muted py-10 text-center">Carregando…</div>}

      {users && (
        <div className="bg-surface border border-border rounded-card overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-muted border-b border-border">
                <th className="text-left font-bold px-3 py-2">Usuário</th>
                <th className="text-left font-bold px-3 py-2">E-mail</th>
                <th className="text-left font-bold px-3 py-2">Último acesso</th>
                <th className="text-left font-bold px-3 py-2">Último login</th>
                <th className="text-left font-bold px-3 py-2">Últimas questões</th>
                <th className="text-left font-bold px-3 py-2">Última revisão</th>
                <th className="text-right font-bold px-3 py-2">Hoje</th>
                <th className="text-right font-bold px-3 py-2">7 dias</th>
                <th className="text-right font-bold px-3 py-2">Revisão 7d</th>
                <th className="text-left font-bold px-3 py-2">Extensão</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => {
                const acc = lastAccess(u)
                const active = u.user_id === openId
                return (
                  <tr key={u.user_id}
                    onClick={() => setOpenId(active ? null : u.user_id)}
                    className={`border-b border-border/60 cursor-pointer transition-colors ${active ? 'bg-primary/10' : 'hover:bg-surface2'}`}>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-text">{u.display_name}</span>
                        <ConcursoBadge name={u.concurso} small />
                      </div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-text select-all">{u.email ?? '—'}</td>
                    <td className="px-3 py-2 whitespace-nowrap" title={fmtFull(acc)}>
                      <span className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle" style={{ background: freshColor(acc) }} />
                      {ago(acc)}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-muted" title={fmtFull(u.last_sign_in_at)}>{ago(u.last_sign_in_at)}</td>
                    <td className="px-3 py-2 whitespace-nowrap text-muted" title={fmtFull(u.last_question_at)}>{ago(u.last_question_at)}</td>
                    <td className="px-3 py-2 whitespace-nowrap text-muted" title={fmtFull(u.last_review_at)}>{ago(u.last_review_at)}</td>
                    <td className="px-3 py-2 text-right tabular-nums font-bold text-text">{Number(u.questions_today)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-text">{Number(u.questions_7d)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-text">{formatDuration(Number(u.review_seconds_7d))}</td>
                    {(() => {
                      const hb = u.ext_last_seen_at === undefined ? null : {
                        version: u.ext_version ?? null, last_seen_at: u.ext_last_seen_at ?? null,
                        last_ok_at: u.ext_last_ok_at ?? null, last_error_at: u.ext_last_error_at ?? null,
                        last_error: u.ext_last_error ?? null,
                      }
                      const st = EXT_STATE_META[extState(hb)]
                      return (
                        <td className="px-3 py-2 whitespace-nowrap"
                          title={[
                            `${st.label}`,
                            `Visto no QConcursos: ${fmtFull(hb?.last_seen_at ?? null)}`,
                            `Último registro ok: ${fmtFull(hb?.last_ok_at ?? null)}`,
                            hb?.last_error_at ? `Último erro (${fmtFull(hb.last_error_at)}): ${hb.last_error ?? ''}` : '',
                          ].filter(Boolean).join('\n')}>
                          <span className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle" style={{ background: st.color }} />
                          <span className="text-text">{hb?.version ? `v${hb.version}` : '—'}</span>
                          <span className="text-muted ml-1">{hb?.last_seen_at ? ago(hb.last_seen_at) : ''}</span>
                        </td>
                      )
                    })()}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {open && <UserHistory key={open.user_id} user={open} />}
    </div>
  )
}

// ── Histórico de um usuário ───────────────────────────────────────────────────

const RANGES = [7, 30, 90] as const
const RATING = ['', 'Difícil', 'Médio', 'Fácil']
const RATING_COLOR = ['', '#c8202f', '#d4a017', '#3f8a5c']

type Item =
  | { type: 'one'; row: ActivityRow }
  | { type: 'conceitos'; rows: ActivityRow[] }   // conceitos avaliados em sequência

function UserHistory({ user }: { user: AdminUserRow }) {
  const [days,  setDays]  = useState<number>(7)
  const [rows,  setRows]  = useState<ActivityRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setRows(null)
    const since = new Date(Date.now() - days * 86_400_000).toISOString()
    supabase.rpc('admin_user_activity', { p_user_id: user.user_id, p_since: since })
      .then(({ data, error }) => {
        if (error) { setError(error.message); return }
        setRows((data ?? []) as ActivityRow[])
      })
  }, [user.user_id, days])

  // Agrupa por dia de estudo (mais recente primeiro); dentro do dia, conceitos
  // avaliados em sequência viram um bloco só
  const byDay = useMemo(() => {
    if (!rows) return []
    const sorted = [...rows].sort((a, b) => b.at.localeCompare(a.at))
    const map = new Map<string, Item[]>()
    for (const r of sorted) {
      const day = studyDayOf(r.at)
      if (!map.has(day)) map.set(day, [])
      const items = map.get(day)!
      const last = items[items.length - 1]
      if (r.kind === 'conceito' && last?.type === 'conceitos') last.rows.push(r)
      else items.push(r.kind === 'conceito' ? { type: 'conceitos', rows: [r] } : { type: 'one', row: r })
    }
    return [...map.entries()].map(([day, items]) => {
      let q = 0, sec = 0, conc = 0
      for (const r of rows.filter(x => studyDayOf(x.at) === day)) {
        if (r.kind === 'questoes') q += Number(r.n1 ?? 0)
        if (r.kind === 'revisao')  sec += Number(r.n1 ?? 0)
        if (r.kind === 'conceito') conc++
      }
      return { day, items, q, sec, conc }
    })
  }, [rows])

  return (
    <div className="bg-surface border border-border rounded-card p-4 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="text-[15px] font-black text-text">Histórico de {user.display_name}</div>
          {user.email && <div className="text-[12px] text-text/80 select-all">{user.email}</div>}
          <div className="text-[11px] text-muted">
            Conta criada em {fmtFull(user.created_at)} · último login {fmtFull(user.last_sign_in_at)} · último acesso {fmtFull(user.last_seen_at)} · {Number(user.conceitos_total)} conceitos cadastrados
          </div>
        </div>
        <div className="flex gap-1">
          {RANGES.map(n => (
            <button key={n} onClick={() => setDays(n)}
              className={`text-[11px] font-bold px-2.5 py-1 rounded-sm border transition-colors ${days === n ? 'border-primary/50 bg-primary/10 text-primary' : 'border-border text-muted hover:text-text'}`}>
              {n} dias
            </button>
          ))}
        </div>
      </div>

      {error && <div className="text-[12px] text-danger">Erro: {error}</div>}
      {!rows && !error && <div className="text-[12px] text-muted">Carregando…</div>}
      {rows && byDay.length === 0 && (
        <div className="text-[12px] text-muted py-6 text-center">Nenhuma atividade nos últimos {days} dias.</div>
      )}

      {byDay.map(({ day, items, q, sec, conc }) => (
        <div key={day} className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2 border-b border-border pb-1">
            <span className="text-[12px] font-black text-text capitalize">{dayTitle(day)}</span>
            <span className="text-[11px] text-muted tabular-nums">
              {q} questões · {conc} conceitos avaliados{sec > 0 && ` · ${formatDuration(sec)} revisando`}
            </span>
          </div>
          <div className="space-y-1">
            {items.map((it, i) => <ActivityLine key={i} item={it} />)}
          </div>
        </div>
      ))}

      {rows && (
        <p className="text-[10px] text-dim">
          Horários no seu fuso. O dia vira às 4h. "Último acesso" é marcado quando o app é aberto (a cada 5 min no máximo);
          logins individuais só aparecem se o log de auditoria do Supabase estiver ativo.
        </p>
      )}
    </div>
  )
}

function ActivityLine({ item }: { item: Item }) {
  const [open, setOpen] = useState(false)

  if (item.type === 'conceitos') {
    const rs = item.rows                       // mais recente primeiro
    const first = rs[rs.length - 1].at, last = rs[0].at
    const counts = [0, 0, 0, 0]
    rs.forEach(r => { counts[Number(r.n1 ?? 0)]++ })
    return (
      <div>
        <button onClick={() => setOpen(o => !o)} className="w-full text-left flex items-center gap-2 text-[12px] hover:bg-surface2 rounded-sm px-1.5 py-1">
          <span className="text-muted tabular-nums w-[88px] shrink-0">{fmtTime(first)}{first !== last && `–${fmtTime(last)}`}</span>
          <span>🧠</span>
          <span className="text-text">Avaliou <b>{rs.length}</b> {rs.length === 1 ? 'conceito' : 'conceitos'}</span>
          <span className="text-[11px] text-muted">
            {[1, 2, 3].filter(n => counts[n] > 0).map(n => (
              <span key={n} style={{ color: RATING_COLOR[n] }} className="mr-1.5">{counts[n]} {RATING[n].toLowerCase()}</span>
            ))}
          </span>
          <span className="text-dim text-[10px] ml-auto">{open ? '▲' : '▼'}</span>
        </button>
        {open && (
          <div className="ml-[104px] mt-0.5 space-y-0.5">
            {rs.map((r, i) => (
              <div key={i} className="text-[11px] flex gap-2">
                <span className="text-dim tabular-nums">{fmtTime(r.at)}</span>
                <span className="font-bold" style={{ color: RATING_COLOR[Number(r.n1 ?? 0)] }}>{RATING[Number(r.n1 ?? 0)]}</span>
                <span className="text-text">{r.title || '(sem título)'}</span>
                <span className="text-dim truncate">{r.detail}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  const r = item.row
  let icon = '•', body: ReactNode = null
  if (r.kind === 'questoes') {
    icon = '📝'
    const n = Number(r.n1 ?? 0)
    body = <><b>{n}</b> {n === 1 ? 'questão' : 'questões'} · {r.title} <span className="text-muted">· {r.detail}</span> <span className="text-dim">({Number(r.n2 ?? 0)} acertos)</span></>
  } else if (r.kind === 'revisao') {
    icon = '⏱'
    const cards = Number(r.n2 ?? 0)
    body = <>Revisão de conceitos: <b>{formatDuration(Number(r.n1 ?? 0))}</b> · {cards} {cards === 1 ? 'card' : 'cards'}{r.detail === 'repeticao' && <span className="text-primary"> · repetição para fixar</span>}</>
  } else if (r.kind === 'login') {
    icon = '🔑'
    body = <>Entrou no app</>
  }
  const time = r.kind === 'revisao' && r.ends_at && r.ends_at !== r.at
    ? `${fmtTime(r.at)}–${fmtTime(r.ends_at)}` : fmtTime(r.at)

  return (
    <div className="flex items-center gap-2 text-[12px] px-1.5 py-1">
      <span className="text-muted tabular-nums w-[88px] shrink-0">{time}</span>
      <span>{icon}</span>
      <span className="text-text min-w-0 truncate">{body}</span>
    </div>
  )
}
