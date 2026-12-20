import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowClockwise, UsersThree } from '@phosphor-icons/react'
import { supabase } from '@/lib/supabase'
import { useStore } from '@/store'
import { useToastStore } from '@/store/toastStore'
import { localDate, studyNow, timeAgo } from '@/lib/utils'
import { EMOJIS, cardKey, type FeedCard, type FeedEmoji } from '@/lib/feed'
import { useMyGroup } from '@/lib/grupos'
import { MyGroupCard } from './GroupGate'

// Aba Grupo: o que o grupo estudou nos últimos 7 dias, montado sozinho a partir
// do que a extensão registra. Ninguém posta nada; os amigos só reagem.
// Sem taxa de acerto: só quantidade e esforço.

const DAYS = 7
const MAX_MATS = 3

function dayLabel(day: string): string {
  const today = studyNow()
  if (day === localDate(today)) return 'Hoje'
  today.setDate(today.getDate() - 1)
  if (day === localDate(today)) return 'Ontem'
  const [y, m, d] = day.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  const wd = dt.toLocaleDateString('pt-BR', { weekday: 'long' })
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}

function namesLine(names: string[]): string {
  if (names.length === 0) return ''
  if (names.length === 1) return `${names[0]} reagiu`
  if (names.length === 2) return `${names[0]} e ${names[1]} reagiram`
  return `${names[0]}, ${names[1]} e mais ${names.length - 2} reagiram`
}

function Avatar({ card, onClick }: { card: FeedCard; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className="relative w-10 h-10 rounded-full shrink-0 overflow-hidden flex items-center justify-center text-[15px] font-black text-muted bg-surface2 border-2 border-border hover:border-primary/60 transition-colors"
      title={`Ver perfil de ${card.display_name}`}>
      {card.display_name.charAt(0).toUpperCase()}
      {card.avatar_url && (
        <img src={card.avatar_url} alt={card.display_name} className="absolute inset-0 w-full h-full object-cover" />
      )}
    </button>
  )
}

function CardBody({ card }: { card: FeedCard }) {
  if (card.kind === 'sequencia') {
    return (
      <p className="text-[14px] text-text">
        🏆 Chegou a <b className="text-warning">{card.streak} dias seguidos</b> de estudo!
      </p>
    )
  }
  if (card.kind === 'revisao') {
    return (
      <p className="text-[14px] text-text">
        🧠 Revisou <b>{card.total}</b> {card.total === 1 ? 'conceito' : 'conceitos'}
      </p>
    )
  }
  const mats = card.mats ?? []
  const rest = mats.length - MAX_MATS
  return (
    <div className="space-y-1.5">
      <p className="text-[14px] text-text">
        📚 Fez <b>{card.total}</b> {card.total === 1 ? 'questão' : 'questões'}
        {card.streak != null && card.streak >= 2 && (
          <span className="ml-2 text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/25 align-middle">
            🔥 {card.streak}º dia seguido
          </span>
        )}
      </p>
      <div className="flex flex-wrap gap-1">
        {mats.slice(0, MAX_MATS).map(m => (
          <span key={m.mat} className="text-[11px] px-2 py-0.5 rounded-sm bg-surface2 border border-border text-muted">
            {m.mat} · <b className="text-text tabular-nums">{m.total}</b>
          </span>
        ))}
        {rest > 0 && (
          <span className="text-[11px] px-2 py-0.5 text-dim">+{rest} {rest === 1 ? 'matéria' : 'matérias'}</span>
        )}
      </div>
    </div>
  )
}

export function Grupo() {
  const navigate = useNavigate()
  const me       = useStore(s => s.userId)
  const addToast = useToastStore(s => s.addToast)
  const { group, setGroup } = useMyGroup(me)
  const [cards, setCards]     = useState<FeedCard[] | null>(null)
  const [names, setNames]     = useState<Map<string, string>>(new Map())
  const [error, setError]     = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy]       = useState<Set<string>>(new Set())

  const load = useCallback(async () => {
    setLoading(true)
    const since = studyNow(); since.setDate(since.getDate() - (DAYS - 1))
    const [feed, profiles] = await Promise.all([
      supabase.rpc('get_feed', { p_since: localDate(since) }),
      supabase.from('user_profiles').select('user_id, display_name'),
    ])
    setLoading(false)
    if (feed.error) {
      setError(feed.error.code === 'PGRST202' || /get_feed/.test(feed.error.message)
        ? 'O feed ainda não foi ativado no banco (scripts/sql/feed.sql).'
        : 'Não foi possível carregar o feed agora.')
      return
    }
    setError(null)
    setCards((feed.data ?? []) as FeedCard[])
    setNames(new Map(((profiles.data ?? []) as { user_id: string; display_name: string }[])
      .map(p => [p.user_id, p.display_name || 'Sem nome'])))
  }, [])

  useEffect(() => { load() }, [load])

  const byDay = useMemo(() => {
    // Os cards já vêm do mais recente para o mais antigo; agrupa por dia de estudo
    const map = new Map<string, FeedCard[]>()
    for (const c of cards ?? []) {
      const list = map.get(c.day)
      if (list) list.push(c); else map.set(c.day, [c])
    }
    return [...map.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([day, items]) => ({ day, items }))
  }, [cards])

  async function toggle(card: FeedCard, emoji: FeedEmoji) {
    if (!me || card.user_id === me) return
    const key = `${cardKey(card)}|${emoji}`
    if (busy.has(key)) return
    const had = card.reactions.some(r => r.emoji === emoji && r.by === me)
    const patch = (fn: (r: FeedCard['reactions']) => FeedCard['reactions']) =>
      setCards(cs => cs?.map(c => cardKey(c) === cardKey(card) ? { ...c, reactions: fn(c.reactions) } : c) ?? cs)

    setBusy(b => new Set(b).add(key))
    patch(rs => had ? rs.filter(r => !(r.emoji === emoji && r.by === me)) : [...rs, { emoji, by: me }])

    const row = { target_user: card.user_id, date: card.day, kind: card.kind, emoji }
    const { error: err } = had
      ? await supabase.from('feed_reacoes').delete()
          .eq('target_user', row.target_user).eq('date', row.date).eq('kind', row.kind)
          .eq('emoji', emoji).eq('reactor', me)
      : await supabase.from('feed_reacoes').insert({ ...row, reactor: me })

    setBusy(b => { const n = new Set(b); n.delete(key); return n })
    if (err && err.code !== '23505') {
      patch(rs => had ? [...rs, { emoji, by: me }] : rs.filter(r => !(r.emoji === emoji && r.by === me)))
      addToast('Não foi possível salvar a reação. Tente de novo.')
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-black text-text flex items-center gap-2">
            <UsersThree size={22} weight="fill" className="text-primary" /> Grupo
          </h1>
          <p className="text-[12px] text-muted">
            O estudo do grupo nos últimos {DAYS} dias, registrado sozinho pela extensão. Reaja para dar força!
          </p>
        </div>
        <button onClick={load} disabled={loading}
          className="shrink-0 flex items-center gap-1.5 text-[12px] font-bold px-3 py-1.5 rounded-sm border border-border text-muted hover:text-text hover:border-primary/50 disabled:opacity-50 transition-colors">
          <ArrowClockwise size={14} weight="bold" className={loading ? 'animate-spin' : ''} />
          Atualizar
        </button>
      </div>

      {group && <MyGroupCard group={group} onChange={setGroup} />}

      {error && (
        <div className="text-[13px] px-4 py-3 rounded-card border border-warning/40 bg-warning/10 text-warning">{error}</div>
      )}

      {!error && cards === null && (
        <div className="text-[13px] text-muted text-center py-10">Carregando o feed…</div>
      )}

      {!error && cards?.length === 0 && (
        <div className="text-[13px] text-muted text-center py-10">
          Ninguém registrou estudo nos últimos {DAYS} dias. Seja o primeiro! 💪
        </div>
      )}

      {byDay.map(group => (
        <section key={group.day} className="space-y-2.5">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-dim">{dayLabel(group.day)}</h2>
          {group.items.map(card => {
            const mine      = card.user_id === me
            const milestone = card.kind === 'sequencia'
            const reactors  = [...new Set(card.reactions.map(r => r.by))].map(id => names.get(id) ?? 'Alguém')
            return (
              <article key={cardKey(card)}
                className={`bg-surface border rounded-card p-4 space-y-3 ${milestone ? 'border-warning/50 bg-warning/5' : mine ? 'border-primary/30' : 'border-border'}`}>
                <div className="flex items-start gap-3">
                  <Avatar card={card} onClick={() => navigate(`/perfil/${card.user_id}`)} />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <button onClick={() => navigate(`/perfil/${card.user_id}`)}
                        className="text-[14px] font-bold text-text hover:text-primary transition-colors">
                        {card.display_name}{mine && <span className="text-muted font-normal"> (você)</span>}
                      </button>
                      <span className="text-[11px] text-dim">{timeAgo(card.last_at)}</span>
                    </div>
                    <CardBody card={card} />
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap pl-[52px]">
                  {EMOJIS.map(e => {
                    const count = card.reactions.filter(r => r.emoji === e.key).length
                    const on    = card.reactions.some(r => r.emoji === e.key && r.by === me)
                    if (mine && count === 0) return null
                    const who = card.reactions.filter(r => r.emoji === e.key).map(r => names.get(r.by) ?? 'Alguém')
                    return (
                      <button key={e.key}
                        onClick={() => toggle(card, e.key)}
                        disabled={mine}
                        title={who.length ? `${e.label}: ${who.join(', ')}` : e.label}
                        className={`flex items-center gap-1 text-[13px] px-2.5 py-1 rounded-full border transition-all ${
                          on ? 'border-primary/60 bg-primary/15 text-text'
                             : 'border-border bg-surface2 text-muted'
                        } ${mine ? 'cursor-default' : 'hover:border-primary/50 active:scale-95'}`}>
                        <span>{e.icon}</span>
                        {count > 0 && <span className="text-[12px] font-bold tabular-nums">{count}</span>}
                      </button>
                    )
                  })}
                  {mine && card.reactions.length === 0 && (
                    <span className="text-[11px] text-dim">Ainda sem reações</span>
                  )}
                </div>
                {reactors.length > 0 && (
                  <p className="text-[11px] text-dim pl-[52px] -mt-1.5">{namesLine(reactors)}</p>
                )}
              </article>
            )
          })}
        </section>
      ))}
    </div>
  )
}
