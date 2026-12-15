import { useState, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '@/store'
import { isDue, dueCount, calcNextDue } from '@/lib/srs'
import type { Conceito } from '@/types'
import { SEFAZ_DISC, discOptionLabel } from '@/lib/skillTreeSefaz'
import { useReviewTimer, formatClock } from '@/lib/reviewTime'

// ── Helpers ───────────────────────────────────────────────────────────────────

type Tab = 'materias' | 'revisar' | 'novo'

// Conceito pré-preenchido a partir de uma questão errada (caderno de erros)
export interface ConceitoPrefill {
  disc:      string
  mat:       string
  titulo:    string
  conteudo:  string
  questaoId: string
}

const LEVEL_OPTIONS = [1, 2, 3, 4, 5]

// Agrupa itens de uma disciplina por nível da matéria: Nível 1, 2, … e por
// último "Sem nível". Dentro de cada nível mantém a ordem recebida.
function groupByLevel<T>(
  items: T[],
  matOf: (item: T) => string,
  levels: Record<string, number> | undefined,
): { level: number | null; items: T[] }[] {
  const map = new Map<number | null, T[]>()
  for (const it of items) {
    const lv = levels?.[matOf(it)] || null  // 0 = sem nível
    if (!map.has(lv)) map.set(lv, [])
    map.get(lv)!.push(it)
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a ?? Infinity) - (b ?? Infinity))
    .map(([level, items]) => ({ level, items }))
}

function LevelHeader({ level, count, right }: { level: number | null; count: number; right?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between px-1 pt-1">
      <div className="flex items-center gap-2">
        <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border ${
          level === null ? 'text-dim border-border' : 'text-primary border-primary/40 bg-primary/10'
        }`}>
          {level === null ? 'Sem nível' : `Nível ${level}`}
        </span>
        <span className="text-[10px] text-muted">{count} matéria{count !== 1 ? 's' : ''}</span>
      </div>
      {right}
    </div>
  )
}

function LevelSelect({ disc, mat }: { disc: string; mat: string }) {
  const level       = useStore(s => s.matLevels[disc]?.[mat] || null)
  const setMatLevel = useStore(s => s.setMatLevel)
  return (
    <select
      value={level ?? ''}
      onClick={e => e.stopPropagation()}
      onChange={e => setMatLevel(disc, mat, e.target.value ? Number(e.target.value) : null)}
      title="Nível da matéria"
      className="bg-surface2 border border-border rounded px-1.5 py-0.5 text-[10px] text-muted focus:outline-none focus:border-primary"
    >
      <option value="">Sem nível</option>
      {LEVEL_OPTIONS.map(n => <option key={n} value={n}>Nível {n}</option>)}
    </select>
  )
}

// ── Favorito ──────────────────────────────────────────────────────────────────
// Lê o estado do store pelo id: na revisão os cards das pilhas são cópias, e a
// estrela precisa refletir a marcação feita agora.
function FavStar({ id, className = '' }: { id: string; className?: string }) {
  const fav            = useStore(s => !!s.conceitos.find(c => c.id === id)?.favorito)
  const updateConceito = useStore(s => s.updateConceito)
  return (
    <button
      onClick={e => { e.stopPropagation(); updateConceito(id, { favorito: !fav }) }}
      title={fav ? 'Remover dos favoritos' : 'Marcar como favorito'}
      aria-pressed={fav}
      className={`text-[18px] leading-none transition-transform hover:scale-110 active:scale-95 ${
        fav ? 'text-warning' : 'text-dim hover:text-warning/70'
      } ${className}`}
    >
      {fav ? '★' : '☆'}
    </button>
  )
}

// ── Card de conceito (expandível) ─────────────────────────────────────────────

function ConceitoCard({ c }: { c: Conceito }) {
  const updateConceito = useStore(s => s.updateConceito)
  const removeConceito = useStore(s => s.removeConceito)
  const disc = useStore(s => s.disc)

  const [open, setOpen]           = useState(false)
  const [editing, setEditing]     = useState(false)
  const [confirming, setConf]     = useState(false)
  const [editTitulo, setET]       = useState(c.titulo)
  const [editConteudo, setEC]     = useState(c.conteudo)
  const [editDisc, setED]         = useState(c.disc)
  const [editMat, setEM]          = useState(c.mat)

  const due      = isDue(c.reviews)
  const reviews  = c.reviews ?? []
  const lastRev  = reviews[reviews.length - 1]
  const accPct   = reviews.length > 0
    ? Math.round(reviews.filter(r => r.rating >= 2).length / reviews.length * 100)
    : null

  const discNames = Object.keys(disc)
  const editMats  = disc[editDisc] ?? []

  function saveEdit() {
    updateConceito(c.id, {
      titulo: editTitulo.trim(),
      conteudo: editConteudo.trim(),
      disc: editDisc,
      mat: editMat,
    })
    setEditing(false)
  }

  return (
    <div className={`border rounded-card overflow-hidden transition-all ${
      open ? 'border-primary/40 bg-surface2' : 'border-border bg-surface'
    }`}>
      <div
        className="flex items-start gap-3 p-3 cursor-pointer hover:bg-surface2/70 transition-colors"
        onClick={() => { setOpen(o => !o); setEditing(false) }}
      >
        <span className="text-base shrink-0 mt-0.5">{due ? '🔔' : '✅'}</span>
        <div className="flex-1 min-w-0">
          <div className="text-[13px] font-semibold text-text leading-snug">{c.titulo}</div>
          {!open && (
            <div className="text-[11px] text-muted mt-0.5 line-clamp-1">{c.conteudo}</div>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <FavStar id={c.id} />
          {accPct !== null && (
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
              accPct >= 70 ? 'text-success border-success/30 bg-success/10'
              : accPct >= 50 ? 'text-warning border-warning/30 bg-warning/10'
              : 'text-danger border-danger/30 bg-danger/10'
            }`}>{accPct}%</span>
          )}
          <span className="text-muted text-xs">{reviews.length}rev</span>
          <span className="text-dim text-xs">{open ? '▲' : '▼'}</span>
        </div>
      </div>

      {open && (
        <div className="px-4 pb-4 pt-2 border-t border-border/50 space-y-3">
          {!editing && (
            <>
              <div className="text-[13px] text-text/90 whitespace-pre-wrap leading-relaxed">
                {c.conteudo}
              </div>
              {lastRev && (
                <div className="text-[11px] text-dim">
                  Última revisão: {new Date(lastRev.ts).toLocaleDateString('pt-BR')} ·{' '}
                  Próxima:{' '}
                  {due
                    ? <span className="text-warning">Hoje</span>
                    : new Date(lastRev.nextDue).toLocaleDateString('pt-BR')
                  }
                </div>
              )}
              <div className="flex gap-2 flex-wrap pt-1">
                <button
                  onClick={e => { e.stopPropagation(); setEditing(true) }}
                  className="text-[12px] text-primary border border-primary/30 px-3 py-1.5 rounded-sm hover:bg-primary/10 transition-all"
                >
                  ✏️ Editar
                </button>
                {!confirming ? (
                  <button
                    onClick={() => setConf(true)}
                    className="text-[12px] text-danger border border-danger/30 px-3 py-1.5 rounded-sm hover:bg-danger/10 transition-all"
                  >
                    Excluir
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] text-muted">Confirmar?</span>
                    <button onClick={() => removeConceito(c.id)} className="text-[12px] text-danger border border-danger/50 px-3 py-1.5 rounded-sm hover:bg-danger/10">Sim</button>
                    <button onClick={() => setConf(false)} className="text-[12px] text-muted border border-border px-3 py-1.5 rounded-sm hover:text-text">Não</button>
                  </div>
                )}
              </div>
            </>
          )}

          {editing && (
            <div className="space-y-3 bg-surface3 rounded-lg p-3 border border-border">
              <div className="text-[11px] font-bold uppercase tracking-widest text-muted">Editar conceito</div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted uppercase tracking-wider">Disciplina</label>
                  <select
                    value={editDisc}
                    onChange={e => { setED(e.target.value); setEM('') }}
                    className="w-full bg-surface2 border border-border rounded px-2 py-1.5 text-[12px] text-text focus:outline-none focus:border-primary"
                  >
                    {discNames.map(d => <option key={d} value={d}>{discOptionLabel(d)}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-muted uppercase tracking-wider">Matéria</label>
                  <select
                    value={editMat}
                    onChange={e => setEM(e.target.value)}
                    className="w-full bg-surface2 border border-border rounded px-2 py-1.5 text-[12px] text-text focus:outline-none focus:border-primary"
                  >
                    {editMats.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase tracking-wider">Conceito / Termo</label>
                <input
                  value={editTitulo}
                  onChange={e => setET(e.target.value)}
                  className="w-full bg-surface2 border border-border rounded px-2.5 py-1.5 text-[12px] text-text focus:outline-none focus:border-primary"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-muted uppercase tracking-wider">Definição / Conteúdo</label>
                <textarea
                  value={editConteudo}
                  onChange={e => setEC(e.target.value)}
                  rows={4}
                  className="w-full bg-surface2 border border-border rounded px-2.5 py-1.5 text-[12px] text-text focus:outline-none focus:border-primary resize-none"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={saveEdit}
                  disabled={!editTitulo.trim() || !editConteudo.trim()}
                  className="text-[12px] font-bold text-white bg-primary px-3 py-1.5 rounded hover:opacity-90 disabled:opacity-50 transition-opacity"
                >
                  Salvar
                </button>
                <button
                  onClick={() => { setEditing(false); setET(c.titulo); setEC(c.conteudo); setED(c.disc); setEM(c.mat) }}
                  className="text-[12px] text-muted border border-border px-3 py-1.5 rounded hover:text-text transition-colors"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── Aba: Por Matéria ──────────────────────────────────────────────────────────

function TabMaterias() {
  const conceitos = useStore(s => s.conceitos)
  const discMap   = useStore(s => s.disc)
  const matLevels = useStore(s => s.matLevels)
  const [search, setSearch]           = useState('')
  const [openGroups, setOpenGroups]   = useState<Set<string>>(new Set())

  const filtered = useMemo(() => {
    if (!search.trim()) return conceitos
    const q = search.toLowerCase()
    return conceitos.filter(c =>
      c.titulo.toLowerCase().includes(q) ||
      c.conteudo.toLowerCase().includes(q) ||
      c.mat.toLowerCase().includes(q) ||
      c.disc.toLowerCase().includes(q)
    )
  }, [conceitos, search])

  // Agrupa: disc → mat → cards
  const groups = useMemo(() => {
    const map = new Map<string, Map<string, Conceito[]>>()
    for (const c of filtered) {
      if (!map.has(c.disc)) map.set(c.disc, new Map())
      const matMap = map.get(c.disc)!
      if (!matMap.has(c.mat)) matMap.set(c.mat, [])
      matMap.get(c.mat)!.push(c)
    }
    // Sem busca, matérias com nível definido aparecem mesmo sem conceitos ainda,
    // para que cada nível mostre a trilha completa.
    // A árvore do foco atual (SEFAZ DF) aparece inteira, mesmo sem conceitos.
    if (!search.trim()) {
      for (const [d, mats] of Object.entries(SEFAZ_DISC)) {
        if (!map.has(d)) map.set(d, new Map())
        for (const m of mats) if (!map.get(d)!.has(m)) map.get(d)!.set(m, [])
      }
      for (const [d, mats] of Object.entries(matLevels)) {
        for (const [m, lv] of Object.entries(mats)) {
          if (!lv) continue
          if (!map.has(d)) map.set(d, new Map())
          if (!map.get(d)!.has(m)) map.get(d)!.set(m, [])
        }
      }
    }
    // Ordena disc pela ordem do discMap
    const discOrder = Object.keys(discMap)
    return [...map.entries()].sort(([a], [b]) => {
      const ia = discOrder.indexOf(a)
      const ib = discOrder.indexOf(b)
      if (ia === -1 && ib === -1) return a.localeCompare(b)
      if (ia === -1) return 1
      if (ib === -1) return -1
      return ia - ib
    })
  }, [filtered, discMap, matLevels, search])

  function toggleGroup(key: string) {
    setOpenGroups(prev => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
  }

  if (conceitos.length === 0) {
    return (
      <div className="py-20 text-center text-muted text-sm">
        Nenhum conceito cadastrado ainda. Crie o primeiro na aba <strong>Novo</strong>.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <input
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Buscar conceito, matéria…"
        className="w-full text-[12px] bg-surface border border-border rounded-lg px-3 py-2 text-text placeholder:text-muted outline-none focus:border-primary"
      />
      <div className="text-[11px] text-muted">{filtered.length} conceito(s)</div>

      {groups.map(([discName, matMap]) => (
        <div key={discName} className="space-y-1">
          <div className="text-[11px] font-black uppercase tracking-wider text-muted px-1">{discName}</div>
          {groupByLevel([...matMap.entries()], ([m]) => m, matLevels[discName]).map(({ level, items }) => (
          <div key={level ?? 'none'} className="space-y-1">
          <LevelHeader level={level} count={items.length} />
          {items.map(([matName, cards]) => {
            const key = `${discName}__${matName}`
            const open = openGroups.has(key)
            const dueN = cards.filter(c => isDue(c.reviews)).length
            return (
              <div key={matName} className="bg-surface border border-border rounded-card overflow-hidden">
                <div
                  role="button"
                  className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-surface2 transition-colors cursor-pointer"
                  onClick={() => toggleGroup(key)}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-text">{matName}</span>
                    <span className="text-[10px] text-muted">{cards.length} conceito{cards.length !== 1 ? 's' : ''}</span>
                    {dueN > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-warning/20 text-warning border border-warning/30">
                        {dueN} p/ revisar
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <LevelSelect disc={discName} mat={matName} />
                    <span className="text-dim text-xs">{open ? '▲' : '▼'}</span>
                  </div>
                </div>
                {open && (
                  <div className="border-t border-border/50 p-3 space-y-2">
                    {cards.length === 0 && (
                      <div className="text-[12px] text-muted py-2 text-center">
                        Nenhum conceito ainda. Crie na aba <strong>Novo</strong>.
                      </div>
                    )}
                    {cards.map(c => <ConceitoCard key={c.id} c={c} />)}
                  </div>
                )}
              </div>
            )
          })}
          </div>
          ))}
        </div>
      ))}
    </div>
  )
}

// ── Aba: Revisar ──────────────────────────────────────────────────────────────

// ── Sistema de 3 baralhos ─────────────────────────────────────────────────────

type PileKey = 'hard' | 'medium' | 'easy'
type SortPhase = 'sorting' | 'select' | 'reviewing'

const PILE_META: Record<PileKey, { label: string; icon: string; color: string; bg: string; border: string }> = {
  hard:   { label: 'Difícil', icon: '😰', color: 'rgba(240,100,80,0.95)',  bg: 'rgba(192,57,43,0.10)',  border: 'rgba(192,57,43,0.55)'  },
  medium: { label: 'Médio',   icon: '🤔', color: 'rgba(245,190,50,0.95)',  bg: 'rgba(212,160,23,0.10)', border: 'rgba(212,160,23,0.55)' },
  easy:   { label: 'Fácil',   icon: '😊', color: 'rgba(100,200,130,0.95)', bg: 'rgba(74,124,89,0.10)',  border: 'rgba(74,124,89,0.55)'  },
}

function DeckVisual({ count, pileKey, large = false }: { count: number; pileKey: PileKey; large?: boolean }) {
  const meta   = PILE_META[pileKey]
  const w      = large ? 100 : 64
  const h      = large ? 120 : 80
  const layers = Math.min(count, 3)

  if (count === 0) return (
    <div style={{ width: w + 8, height: h + 10 }} className="flex items-center justify-center">
      <div className="w-full rounded-xl border-2 border-dashed opacity-20"
        style={{ height: h, borderColor: meta.border }} />
    </div>
  )

  return (
    <div className="relative" style={{ width: w + 8, height: h + 10 }}>
      {Array.from({ length: layers }).map((_, i) => {
        const depth = layers - i
        return (
          <div key={i} className="absolute rounded-xl" style={{
            width: w, height: h,
            top: depth * 3, left: depth * 2,
            background: meta.bg,
            border: `1.5px solid ${meta.border}`,
            opacity: 0.2 + (i / layers) * 0.3,
          }} />
        )
      })}
      <div className="absolute top-0 left-0 rounded-xl flex flex-col items-center justify-center gap-1"
        style={{ width: w, height: h, background: meta.bg, border: `2px solid ${meta.border}` }}>
        <span style={{ fontSize: large ? 24 : 16 }}>{meta.icon}</span>
        <span className="font-black leading-none" style={{ fontSize: large ? 34 : 20, color: meta.color }}>{count}</span>
      </div>
    </div>
  )
}

// ── Sessão de triagem (3 baralhos) ────────────────────────────────────────────

// Excluir o conceito no meio da revisão (às vezes só na revisão se nota que o card
// não faz sentido). Confirmação inline; a exclusão é permanente.
function DeleteDuringReview({ onConfirm }: { onConfirm: () => void }) {
  const [confirming, setConfirming] = useState(false)
  if (!confirming) {
    return (
      <div className="text-center">
        <button onClick={() => setConfirming(true)}
          className="text-[11px] text-muted hover:text-danger transition-colors">
          🗑 Excluir este conceito
        </button>
      </div>
    )
  }
  return (
    <div className="flex items-center justify-center gap-2 flex-wrap">
      <span className="text-[11px] text-danger">Excluir permanentemente? Não dá para desfazer.</span>
      <button onClick={onConfirm}
        className="text-[11px] font-bold text-danger border border-danger/50 px-3 py-1 rounded-sm hover:bg-danger/10">
        Excluir
      </button>
      <button onClick={() => setConfirming(false)}
        className="text-[11px] text-muted border border-border px-3 py-1 rounded-sm hover:text-text">
        Cancelar
      </button>
    </div>
  )
}

// Relógio da sessão de revisão (tempo ativo; vira métrica no painel e no ranking)
function TimerPill({ seconds, idle }: { seconds: number; idle: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1 text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-sm border"
      style={idle
        ? { color: 'rgb(var(--color-dim))', borderColor: 'rgba(255,255,255,0.08)' }
        : { color: 'rgb(var(--color-text))', borderColor: 'rgba(255,255,255,0.15)' }}
      title={idle ? 'Pausado: aba oculta ou 2 min sem interação' : 'Tempo de revisão desta sessão'}
    >
      ⏱ {formatClock(seconds)}{idle && ' ⏸'}
    </span>
  )
}

// `practice`: repetição de um deck já revisado, só para fixar. Não grava revisão
// (o SRS aumenta o intervalo a cada revisão, e repetir no mesmo dia o inflaria).
function TriageSession({ queue, onFinish, onRepeat, practice = false, favTraining = false }: {
  queue: Conceito[]
  onFinish: () => void
  onRepeat: (ids: string[]) => void
  practice?: boolean
  favTraining?: boolean   // treino só dos favoritos (também não mexe no SRS)
}) {
  const updateConceito = useStore(s => s.updateConceito)
  const removeConceito = useStore(s => s.removeConceito)
  const timer          = useReviewTimer(practice)
  const clock          = <TimerPill seconds={timer.seconds} idle={timer.idle} />

  const [phase,         setPhase]         = useState<SortPhase>('sorting')
  const [sortIdx,       setSortIdx]       = useState(0)
  const [flipped,       setFlipped]       = useState(false)
  const [piles,         setPiles]         = useState<Record<PileKey, Conceito[]>>({ hard: [], medium: [], easy: [] })
  const [reviewingKey,  setReviewingKey]  = useState<'hard' | 'medium' | null>(null)
  const [reviewIdx,     setReviewIdx]     = useState(0)
  const [reviewFlip,    setReviewFlip]    = useState(false)
  const [reviewedPiles, setReviewedPiles] = useState<Set<PileKey>>(new Set())
  const [deletedIds,    setDeletedIds]    = useState<Set<string>>(new Set())
  const deletedCount = deletedIds.size

  const sortCard = queue[sortIdx] ?? null
  const sortPct  = queue.length > 0 ? (sortIdx / queue.length) * 100 : 0

  function classify(pile: PileKey) {
    if (!sortCard) return
    timer.markCard()
    if (pile === 'easy' && !practice) {
      const nextDue = calcNextDue(sortCard.reviews ?? [], 3)
      updateConceito(sortCard.id, {
        reviews: [...(sortCard.reviews ?? []), { ts: Date.now(), rating: 3 as const, nextDue }],
      })
    }
    setPiles(prev => ({ ...prev, [pile]: [...prev[pile], sortCard] }))
    setFlipped(false)
    const next = sortIdx + 1
    setSortIdx(next)
    if (next >= queue.length) setPhase('select')
  }

  function deleteSortCard() {
    if (!sortCard) return
    timer.markCard()
    removeConceito(sortCard.id)
    setDeletedIds(prev => new Set([...prev, sortCard.id]))
    setFlipped(false)
    const next = sortIdx + 1
    setSortIdx(next)
    if (next >= queue.length) setPhase('select')
  }

  function startPileReview(key: 'hard' | 'medium') {
    setReviewingKey(key)
    setReviewIdx(0)
    setReviewFlip(false)
    setPhase('reviewing')
  }

  function rateCard(rating: 1 | 2 | 3) {
    const key         = reviewingKey!
    const currentPile = piles[key]
    const card        = currentPile[reviewIdx]
    timer.markCard()

    // Apply SRS (não na repetição de treino)
    if (!practice) {
      const nextDue = calcNextDue(card.reviews ?? [], rating)
      updateConceito(card.id, {
        reviews: [...(card.reviews ?? []), { ts: Date.now(), rating, nextDue }],
      })
    }

    // Move card to target pile based on rating:
    //   Fácil  (3) → easy  (always)
    //   Difícil(1) → hard  (só se não estava já no hard)
    //   Médio  (2) → consumido (removido, SRS aplicado)
    const targetPile: PileKey | null =
      rating === 3 ? 'easy' :
      rating === 1 && key !== 'hard' ? 'hard' :
      null  // consumed

    takeFromPile(key, targetPile)
  }

  function deleteReviewCard() {
    const key  = reviewingKey!
    const card = piles[key][reviewIdx]
    if (!card) return
    timer.markCard()
    removeConceito(card.id)
    setDeletedIds(prev => new Set([...prev, card.id]))
    takeFromPile(key, null)
  }

  // Tira o card atual da pilha em revisão e, se houver, o põe em `targetPile`.
  function takeFromPile(key: 'hard' | 'medium', targetPile: PileKey | null) {
    const currentPile = piles[key]
    const card        = currentPile[reviewIdx]

    // Remove card from current pile (posição removida, próximo card sobe ao mesmo índice)
    const newCurrentPile = currentPile.filter((_, i) => i !== reviewIdx)

    setPiles(prev => ({
      ...prev,
      [key]: newCurrentPile,
      ...(targetPile ? { [targetPile]: [...prev[targetPile], card] } : {}),
    }))

    setReviewFlip(false)

    // Termina revisão se a pilha esvaziou ou o índice passou do fim
    if (newCurrentPile.length === 0 || reviewIdx >= newCurrentPile.length) {
      if (newCurrentPile.length === 0) {
        setReviewedPiles(prev => new Set([...prev, key]))
      }
      setReviewingKey(null)
      setPhase('select')
    }
    // Não altera reviewIdx: o próximo card já ocupa a mesma posição após remoção
  }

  // ── TRIAGEM: classificar ────────────────────────────────────────────────────
  if (phase === 'sorting') {
    return (
      <div className="max-w-xl mx-auto space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between">
          <button onClick={onFinish} className="text-[11px] text-muted hover:text-text transition-colors">← Matérias</button>
          <div className="flex items-center gap-2">
            {clock}
            <span className="text-[11px] text-muted">{sortIdx + 1} / {queue.length}</span>
          </div>
        </div>

        {practice && (
          <div className="text-[11px] text-center px-3 py-1.5 rounded-sm border border-primary/30 bg-primary/5 text-primary">
            {favTraining ? '⭐ Treino de favoritos' : '🔁 Repetição para fixar'}: não altera o agendamento das revisões
          </div>
        )}
        {/* Progress */}
        <div className="bg-surface3 rounded-full h-1 overflow-hidden">
          <div className="bg-warning h-full rounded-full transition-all duration-300" style={{ width: `${sortPct}%` }} />
        </div>

        {/* ── Baralhos — sempre visíveis no topo ── */}
        <div className="grid grid-cols-3 gap-2">
          {(['hard', 'medium', 'easy'] as PileKey[]).map(key => {
            const m     = PILE_META[key]
            const count = piles[key].length
            return (
              <div key={key}
                className="flex items-center gap-2 px-3 py-2 rounded-lg transition-all duration-200"
                style={{
                  background:  m.bg,
                  border:      `1.5px solid ${m.border}`,
                  opacity:     count > 0 ? 1 : 0.30,
                }}
              >
                <span className="text-base shrink-0">{m.icon}</span>
                <div className="min-w-0">
                  <div className="font-black text-[22px] leading-none tabular-nums" style={{ color: m.color }}>{count}</div>
                  <div className="text-[9px] font-bold uppercase tracking-wider truncate" style={{ color: m.color, opacity: 0.75 }}>{m.label}</div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Botão para ir aos baralhos antes de terminar */}
        {sortIdx > 0 && (
          <button
            onClick={() => setPhase('select')}
            className="w-full py-1.5 rounded-sm text-[11px] font-bold transition-all hover:brightness-110"
            style={{ background: 'rgba(212,160,23,0.08)', border: '1px solid rgba(212,160,23,0.30)', color: 'rgba(245,190,50,0.85)' }}
          >
            Ver baralhos → ({sortIdx} classificado{sortIdx !== 1 ? 's' : ''}, {queue.length - sortIdx} restante{queue.length - sortIdx !== 1 ? 's' : ''})
          </button>
        )}

        {sortCard && (
          <div className="text-[11px] text-muted text-center">{sortCard.disc} · {sortCard.mat}</div>
        )}

        {/* Card */}
        {sortCard && (
          <div
            className="relative bg-surface border border-warning/20 rounded-card p-6 min-h-[140px] flex flex-col justify-center cursor-pointer hover:border-warning/40 transition-colors"
            onClick={() => setFlipped(f => !f)}
          >
            <FavStar id={sortCard.id} className="absolute top-3 right-3" />
            {!flipped ? (
              <div className="space-y-2 text-center">
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted">Conceito</div>
                <div className="text-[18px] font-black text-text">{sortCard.titulo}</div>
                <div className="text-[11px] text-dim mt-4">Clique para revelar</div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted text-center">Definição</div>
                <div className="text-[14px] text-text/90 whitespace-pre-wrap leading-relaxed">{sortCard.conteudo}</div>
              </div>
            )}
          </div>
        )}

        {/* Botões de classificação */}
        {flipped ? (
          <div className="grid grid-cols-3 gap-2">
            {(['hard', 'medium', 'easy'] as PileKey[]).map(key => {
              const m = PILE_META[key]
              return (
                <button key={key} onClick={() => classify(key)}
                  className="py-2.5 rounded-card text-[12px] font-bold transition-all hover:brightness-110 active:scale-95"
                  style={{ background: m.bg, border: `1px solid ${m.border}`, color: m.color }}>
                  {m.icon} {m.label}
                </button>
              )
            })}
          </div>
        ) : (
          <button onClick={() => setFlipped(true)}
            className="w-full py-2.5 rounded-card bg-gradient-to-r from-warning to-orange-500 text-white font-bold text-[13px] hover:opacity-90 transition-opacity">
            Revelar
          </button>
        )}

        {sortCard && <DeleteDuringReview key={sortCard.id} onConfirm={deleteSortCard} />}
      </div>
    )
  }

  // ── SELEÇÃO: escolher qual baralho revisar ──────────────────────────────────
  if (phase === 'select') {
    const hardPending   = piles.hard.length > 0
    const mediumPending = piles.medium.length > 0
    const allDone       = !hardPending && !mediumPending

    const remaining = queue.length - sortIdx
    // Repete só o que já passou pela triagem (sem os excluídos)
    const repeatIds = queue.slice(0, sortIdx).map(c => c.id).filter(id => !deletedIds.has(id))

    return (
      <div className="max-w-xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <button onClick={onFinish} className="text-[11px] text-muted hover:text-text transition-colors">← Matérias</button>
          <div className="flex items-center gap-2">
            {clock}
            {remaining > 0 && (
              <button
                onClick={() => setPhase('sorting')}
                className="text-[11px] font-bold px-3 py-1 rounded-sm transition-all hover:brightness-110"
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(165,150,125,0.85)' }}
              >
                ↩ Continuar triagem ({remaining} restantes)
              </button>
            )}
            <span className="text-[11px] text-muted">
              {sortIdx - deletedCount} classificados{deletedCount > 0 && ` · ${deletedCount} excluído${deletedCount !== 1 ? 's' : ''}`}
            </span>
          </div>
        </div>

        {/* 3 baralhos */}
        <div className="grid grid-cols-3 gap-3">
          {(['hard', 'medium', 'easy'] as PileKey[]).map(key => {
            const m       = PILE_META[key]
            const count   = piles[key].length
            const isDone  = key !== 'easy' && reviewedPiles.has(key as PileKey)
            const pending = key !== 'easy' && !isDone && count > 0
            return (
              <div key={key} className="flex flex-col items-center gap-3 p-3 rounded-xl"
                style={{ background: m.bg, border: `1.5px solid ${m.border}` }}>
                <DeckVisual count={count} pileKey={key} large />
                <div className="text-center">
                  <div className="text-[13px] font-black" style={{ color: m.color }}>{m.label}</div>
                  <div className="text-[10px] text-muted">{count} card{count !== 1 ? 's' : ''}</div>
                </div>
                {key === 'easy' ? (
                  <div className="text-[10px] font-semibold text-center" style={{ color: count > 0 ? m.color : 'rgba(100,90,120,0.5)' }}>
                    {count > 0 ? (practice ? '✓ Fixado' : '✓ SRS aplicado') : '—'}
                  </div>
                ) : isDone ? (
                  <div className="text-[11px] font-bold text-success">✓ Revisado</div>
                ) : pending ? (
                  <button onClick={() => startPileReview(key as 'hard' | 'medium')}
                    className="w-full py-1.5 rounded-lg text-[12px] font-bold transition-all hover:brightness-110 active:scale-95"
                    style={{ background: `rgba(0,0,0,0.15)`, color: m.color, border: `1px solid ${m.border}` }}>
                    Revisar →
                  </button>
                ) : (
                  <div className="text-[10px] text-muted italic">—</div>
                )}
              </div>
            )
          })}
        </div>

        {/* Hint text */}
        {!allDone && (hardPending || mediumPending) && (
          <p className="text-[11px] text-muted text-center">
            Escolha um baralho para revisar. Cards <span style={{ color: PILE_META.easy.color }}>Fáceis</span> já tiveram o SRS aplicado e não precisam de revisão agora.
          </p>
        )}

        {repeatIds.length > 0 && (
          <button onClick={() => onRepeat(repeatIds)}
            className="w-full py-2.5 rounded-card border border-primary/40 bg-primary/10 text-[13px] font-bold text-primary hover:bg-primary/15 transition-colors">
            🔁 Repetir {repeatIds.length === 1 ? 'este card' : `estes ${repeatIds.length} cards`} para fixar
          </button>
        )}

        <button onClick={onFinish}
          className="w-full py-2.5 rounded-card border border-border text-[13px] font-bold text-muted hover:text-text hover:bg-surface2 transition-colors">
          {allDone ? '✓ Concluído — voltar às matérias' : '← Voltar sem revisar'}
        </button>
      </div>
    )
  }

  // ── REVISÃO: revisar um baralho específico ──────────────────────────────────
  if (phase === 'reviewing' && reviewingKey) {
    const pile     = piles[reviewingKey]
    const revCard  = pile[reviewIdx]
    const meta     = PILE_META[reviewingKey]
    const revPct   = pile.length > 0 ? (reviewIdx / pile.length) * 100 : 0
    const remaining = pile.length - reviewIdx

    if (!revCard) return null

    return (
      <div className="max-w-xl mx-auto space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <button onClick={() => { setReviewFlip(false); setReviewIdx(0); setReviewingKey(null); setPhase('select') }}
            className="text-[11px] text-muted hover:text-text transition-colors">
            ← Baralhos
          </button>
          <div className="flex items-center gap-2">
            {clock}
            <span className="text-[11px] text-muted">{reviewIdx + 1} / {pile.length}</span>
          </div>
        </div>

        {practice && (
          <div className="text-[11px] text-center px-3 py-1.5 rounded-sm border border-primary/30 bg-primary/5 text-primary">
            {favTraining ? '⭐ Treino de favoritos' : '🔁 Repetição para fixar'}: não altera o agendamento das revisões
          </div>
        )}
        {/* Banner */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-sm"
          style={{ background: meta.bg, border: `1px solid ${meta.border}` }}>
          <span className="text-sm">{meta.icon}</span>
          <span className="text-[11px] font-bold" style={{ color: meta.color }}>
            Revisando {meta.label}s — {remaining} restante{remaining !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Progress */}
        <div className="bg-surface3 rounded-full h-1 overflow-hidden">
          <div className="h-full rounded-full transition-all duration-300"
            style={{ width: `${revPct}%`, background: meta.border }} />
        </div>

        <div className="text-[11px] text-muted text-center">{revCard.disc} · {revCard.mat}</div>

        {/* Card */}
        <div
          className="relative bg-surface rounded-card p-6 min-h-[160px] flex flex-col justify-center cursor-pointer transition-colors"
          style={{ border: `1px solid ${reviewFlip ? meta.border : 'rgba(255,255,255,0.07)'}` }}
          onClick={() => setReviewFlip(f => !f)}
        >
          <FavStar id={revCard.id} className="absolute top-3 right-3" />
          {!reviewFlip ? (
            <div className="space-y-2 text-center">
              <div className="text-[10px] font-bold uppercase tracking-widest text-muted">Conceito</div>
              <div className="text-[18px] font-black text-text">{revCard.titulo}</div>
              <div className="text-[11px] text-dim mt-4">Clique para revelar</div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-widest text-muted text-center">Definição</div>
              <div className="text-[14px] text-text/90 whitespace-pre-wrap leading-relaxed">{revCard.conteudo}</div>
            </div>
          )}
        </div>

        {/* Rating */}
        {reviewFlip ? (
          <div className="grid grid-cols-3 gap-2">
            {(['hard', 'medium', 'easy'] as PileKey[]).map((key, i) => {
              const m = PILE_META[key]
              const rating = (i + 1) as 1 | 2 | 3
              return (
                <button key={key} onClick={() => rateCard(rating)}
                  className="py-2.5 rounded-card text-[12px] font-bold transition-all hover:brightness-110 active:scale-95"
                  style={{ background: m.bg, border: `1px solid ${m.border}`, color: m.color }}>
                  {m.icon} {m.label}
                </button>
              )
            })}
          </div>
        ) : (
          <button onClick={() => setReviewFlip(true)}
            className="w-full py-2.5 rounded-card font-bold text-[13px] text-white hover:opacity-90 transition-opacity"
            style={{ background: `linear-gradient(135deg, ${meta.border}, ${meta.color})` }}>
            Revelar
          </button>
        )}

        <DeleteDuringReview key={revCard.id} onConfirm={deleteReviewCard} />
      </div>
    )
  }

  return null
}

// ── Aba: Revisar (seleção de matérias) ────────────────────────────────────────

// ── Revisão em partes ────────────────────────────────────────────────────────
// Muitas matérias com dezenas de conceitos: a revisão é dividida em partes de
// CHUNK conceitos. Ordem: vencidos (o mais atrasado primeiro), nunca revisados,
// depois os demais pelo próximo vencimento.
const CHUNK_KEY = 'studybi:conceitos-chunk'
const CHUNK_OPTIONS = [10, 20, 30, 0] as const   // 0 = todos

function loadChunk(): number {
  const raw = localStorage.getItem(CHUNK_KEY)
  const n = raw === null ? NaN : Number(raw)   // sem preferência salva → 20
  return (CHUNK_OPTIONS as readonly number[]).includes(n) ? n : 20
}

const lastDue = (c: Conceito) => c.reviews?.length ? c.reviews[c.reviews.length - 1].nextDue : null

function reviewOrder(list: Conceito[]): Conceito[] {
  const rank = (c: Conceito) => (isDue(c.reviews) ? (c.reviews?.length ? 0 : 1) : 2)
  return [...list].sort((a, b) =>
    rank(a) - rank(b) || (lastDue(a) ?? a.ts) - (lastDue(b) ?? b.ts))
}

function TabRevisar() {
  const conceitos = useStore(s => s.conceitos)
  const matLevels = useStore(s => s.matLevels)

  // Agrupa por "disc__mat", calcula due total e due p/ matéria
  const groups = useMemo(() => {
    const map = new Map<string, { disc: string; mat: string; total: number; due: number; fav: number }>()
    for (const c of conceitos) {
      const key = `${c.disc}__${c.mat}`
      if (!map.has(key)) map.set(key, { disc: c.disc, mat: c.mat, total: 0, due: 0, fav: 0 })
      const g = map.get(key)!
      g.total++
      if (isDue(c.reviews)) g.due++
      if (c.favorito) g.fav++
    }
    return [...map.values()].sort((a, b) =>
      a.disc.localeCompare(b.disc) || a.mat.localeCompare(b.mat)
    )
  }, [conceitos])

  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [queue,    setQueue]    = useState<Conceito[] | null>(null)
  const [chunk,    setChunk]    = useState<number>(loadChunk)
  // Conceitos já revisados nesta visita: a próxima parte não os repete
  const [seen,     setSeen]     = useState<Set<string>>(new Set())
  const [partDone, setPartDone] = useState(0)   // partes concluídas nesta visita
  const [practice, setPractice] = useState(false)   // repetição de um deck para fixar
  const [runKey,   setRunKey]   = useState(0)       // reinicia a sessão ao repetir
  const [repeating, setRepeating] = useState(false) // sessão atual é uma repetição
  // Só favoritos: treina os cards marcados com ★, sem alterar o agendamento (SRS)
  const [favOnly,  setFavOnly]  = useState(false)
  const [favRun,   setFavRun]   = useState(false)   // sessão atual começou em "só favoritos"
  const favTotal = useMemo(() => conceitos.filter(c => c.favorito).length, [conceitos])

  // Agrupa por disc para exibição
  const byDisc = useMemo(() => {
    const map = new Map<string, typeof groups>()
    for (const g of groups) {
      if (!map.has(g.disc)) map.set(g.disc, [])
      map.get(g.disc)!.push(g)
    }
    return [...map.entries()]
  }, [groups])

  // Conceitos das matérias escolhidas (ou de todas), ainda não vistos nesta visita
  const keys = selected.size > 0 ? selected : new Set(groups.map(g => `${g.disc}__${g.mat}`))
  const pool = reviewOrder(conceitos.filter(c =>
    keys.has(`${c.disc}__${c.mat}`) && !seen.has(c.id) && (!favOnly || c.favorito)))
  const nextPart = chunk > 0 ? pool.slice(0, chunk) : pool
  const poolDue  = pool.filter(c => isDue(c.reviews)).length

  function changeChunk(n: number) {
    setChunk(n)
    localStorage.setItem(CHUNK_KEY, String(n))
  }

  function handleFinish() {
    setQueue(null)
    if (!repeating) setPartDone(n => n + 1)
    setPractice(false)
    setRepeating(false)
    setFavRun(false)
  }

  // Repete o mesmo deck em modo treino, com os dados atuais (sem os excluídos)
  function handleRepeat(ids: string[]) {
    const byId = new Map(conceitos.map(c => [c.id, c]))
    const again = ids.map(id => byId.get(id)).filter((c): c is Conceito => !!c)
    if (!again.length) return handleFinish()
    if (!repeating) setPartDone(n => n + 1)
    setPractice(true)
    setRepeating(true)
    setRunKey(k => k + 1)
    setQueue(again)
  }

  function startReview() {
    if (!nextPart.length) return
    setSeen(prev => new Set([...prev, ...nextPart.map(c => c.id)]))
    setPractice(favOnly)
    setFavRun(favOnly)
    setRepeating(false)
    setRunKey(k => k + 1)
    setQueue(nextPart)
  }

  function resetVisit() {
    setSeen(new Set())
    setPartDone(0)
    setSelected(new Set())
  }

  // Trocar o modo recomeça a visita: os favoritos podem já ter passado como "vistos"
  function toggleFavOnly() {
    setFavOnly(f => !f)
    setSeen(new Set())
    setPartDone(0)
  }

  if (queue !== null) {
    return <TriageSession key={runKey} queue={queue} onFinish={handleFinish} onRepeat={handleRepeat} practice={practice} favTraining={favRun} />
  }

  if (conceitos.length === 0) {
    return (
      <div className="py-20 text-center text-muted text-sm">
        Nenhum conceito cadastrado ainda. Crie o primeiro na aba <strong>Novo</strong>.
      </div>
    )
  }

  function toggleKey(key: string) {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(key) ? next.delete(key) : next.add(key)
      return next
    })
  }

  function toggleKeys(keys: string[], on: boolean) {
    setSelected(prev => {
      const next = new Set(prev)
      for (const k of keys) on ? next.add(k) : next.delete(k)
      return next
    })
  }

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="text-[12px] text-muted">
        Selecione as matérias que quer revisar, ou deixe tudo desmarcado para revisar todas.
      </div>

      <button
        onClick={toggleFavOnly}
        disabled={favTotal === 0 && !favOnly}
        className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-card border text-left transition-all disabled:opacity-50 ${
          favOnly ? 'border-warning/60 bg-warning/10' : 'border-border bg-surface hover:bg-surface2'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span className={`text-[18px] leading-none ${favOnly ? 'text-warning' : 'text-dim'}`}>{favOnly ? '★' : '☆'}</span>
          <div>
            <div className="text-[13px] font-bold text-text">Só favoritos</div>
            <div className="text-[11px] text-muted">
              {favTotal === 0
                ? 'Marque cards com ☆ durante a revisão para treinar só eles'
                : 'Treino livre: não altera o agendamento das revisões'}
            </div>
          </div>
        </div>
        <span className="text-[11px] font-bold text-warning shrink-0">{favTotal} ★</span>
      </button>

      {/* Lista de matérias */}
      <div className="space-y-3">
        {byDisc.map(([discName, mats]) => (
          <div key={discName} className="space-y-1">
            <div className="text-[11px] font-black uppercase tracking-wider text-muted px-1">{discName}</div>
            {groupByLevel(mats, g => g.mat, matLevels[discName]).map(({ level, items }) => {
              const levelKeys = items.map(g => `${g.disc}__${g.mat}`)
              const allSel    = levelKeys.every(k => selected.has(k))
              return (
            <div key={level ?? 'none'} className="space-y-1">
            <LevelHeader
              level={level}
              count={items.length}
              right={
                <button
                  onClick={() => toggleKeys(levelKeys, !allSel)}
                  className="text-[10px] font-bold text-primary hover:underline"
                >
                  {allSel ? 'Desmarcar nível' : 'Selecionar nível'}
                </button>
              }
            />
            {items.map(g => {
              const key = `${g.disc}__${g.mat}`
              const sel = selected.has(key)
              return (
                <button
                  key={key}
                  onClick={() => toggleKey(key)}
                  className={`w-full flex items-center justify-between px-4 py-2.5 rounded-card border transition-all text-left ${
                    sel
                      ? 'border-primary/60 bg-primary/8 text-text'
                      : 'border-border bg-surface text-text hover:bg-surface2'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                      sel ? 'border-primary bg-primary' : 'border-border'
                    }`}>
                      {sel && <span className="text-white text-[10px] font-black leading-none">✓</span>}
                    </span>
                    <span className="text-[13px] font-medium">{g.mat}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {g.fav > 0 && (
                      <span className="text-[10px] font-bold text-warning" title="Favoritos">★ {g.fav}</span>
                    )}
                    {!favOnly && g.due > 0 && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-warning/20 text-warning border border-warning/30">
                        {g.due} vencido{g.due !== 1 ? 's' : ''}
                      </span>
                    )}
                    <span className="text-[11px] text-muted">{g.total} total</span>
                  </div>
                </button>
              )
            })}
            </div>
              )
            })}
          </div>
        ))}
      </div>

      {/* Revisão em partes */}
      <div className="pt-1 space-y-2.5">
        {partDone > 0 && (
          <div className="rounded-card border border-success/40 bg-success/10 px-4 py-3 text-[12px] text-text flex items-center justify-between gap-3 flex-wrap">
            <span>
              ✓ {partDone} parte{partDone !== 1 ? 's' : ''} concluída{partDone !== 1 ? 's' : ''}.{' '}
              {pool.length > 0
                ? <>Faltam <strong>{pool.length}</strong> conceito{pool.length !== 1 ? 's' : ''} nessas matérias.</>
                : <>Você revisou tudo o que escolheu.</>}
            </span>
            <button onClick={resetVisit} className="text-[11px] font-bold text-muted hover:text-text underline">
              Recomeçar do zero
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <span className="text-[12px] text-muted">Conceitos por parte</span>
          <div className="flex gap-1 bg-surface border border-border rounded-sm p-1">
            {CHUNK_OPTIONS.map(n => (
              <button
                key={n}
                onClick={() => changeChunk(n)}
                className={`text-[12px] font-bold px-3 py-1 rounded-sm transition-colors ${
                  chunk === n ? 'bg-primary text-white' : 'text-muted hover:text-text'
                }`}
              >
                {n === 0 ? 'Todos' : n}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={startReview}
          disabled={nextPart.length === 0}
          className="w-full py-3 rounded-card font-bold text-[14px] text-white bg-gradient-to-r from-primary2 to-primary hover:brightness-110 disabled:opacity-40 transition"
        >
          {nextPart.length === 0
            ? (favOnly ? 'Nenhum favorito nessas matérias' : 'Nada para revisar nessas matérias')
            : <>
                ▶ {partDone > 0 ? 'Continuar: próxima parte' : favOnly ? 'Treinar favoritos' : 'Revisar'} · {nextPart.length} conceito{nextPart.length !== 1 ? 's' : ''}
                {pool.length > nextPart.length && <span className="opacity-80"> de {pool.length}</span>}
              </>}
        </button>
        {nextPart.length > 0 && (
          <div className="text-[11px] text-muted text-center">
            {favOnly
              ? 'Só os cards marcados com ★'
              : poolDue > 0
              ? `Os vencidos vêm primeiro (${poolDue} no total)`
              : 'Nenhum vencido: os que vencem antes vêm primeiro'}
            {chunk > 0 && pool.length > chunk && ` · ${Math.ceil(pool.length / chunk)} partes de até ${chunk}`}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Aba: Novo ─────────────────────────────────────────────────────────────────

function TabNovo({ prefill }: { prefill?: ConceitoPrefill }) {
  const disc         = useStore(s => s.disc)
  const userId       = useStore(s => s.userId)
  const addConceito  = useStore(s => s.addConceito)
  const navigate     = useNavigate()

  // A disciplina/matéria da questão pode não estar na lista (grafia antiga):
  // entra como opção extra para não trocar de matéria sem querer.
  const discNames = prefill && !disc[prefill.disc] ? [prefill.disc, ...Object.keys(disc)] : Object.keys(disc)
  const [selDisc,   setSelDisc]   = useState(prefill?.disc ?? discNames[0] ?? '')
  const [selMat,    setSelMat]    = useState(prefill?.mat ?? disc[discNames[0]]?.[0] ?? '')
  const [titulo,    setTitulo]    = useState(prefill?.titulo ?? '')
  const [conteudo,  setConteudo]  = useState(prefill?.conteudo ?? '')
  const [saved,     setSaved]     = useState(false)
  const [origem,    setOrigem]    = useState<string | null>(prefill?.questaoId ?? null)
  const [fromErro,  setFromErro]  = useState(false)   // acabou de salvar um conceito vindo de questão

  const baseMats = disc[selDisc] ?? []
  const mats  = prefill && selDisc === prefill.disc && !baseMats.includes(prefill.mat) ? [prefill.mat, ...baseMats] : baseMats
  const valid = titulo.trim() && conteudo.trim() && selDisc && selMat

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!valid || !userId) return
    addConceito({
      id:       crypto.randomUUID(),
      user_id:  userId,
      ts:       Date.now(),
      disc:     selDisc,
      mat:      selMat,
      titulo:   titulo.trim(),
      conteudo: conteudo.trim(),
      reviews:  [],
      ...(origem ? { origem_questao_id: origem } : {}),
    })
    setFromErro(!!origem)
    setOrigem(null)
    setTitulo('')
    setConteudo('')
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="max-w-2xl mx-auto">
      <form onSubmit={submit} className="bg-surface border border-border rounded-card p-6 space-y-4">
        <div className="text-[11px] font-bold uppercase tracking-widest text-muted">Novo Conceito</div>
        {origem && (
          <div className="text-[12px] px-3 py-2 rounded-sm border border-danger/30 bg-danger/5 text-text/90">
            📌 Criando a partir de uma questão errada. Reescreva o que você precisa lembrar: a regra, a pegadinha ou o conceito que faltou.
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-widest text-muted">Disciplina</label>
            <select
              value={selDisc}
              onChange={e => { setSelDisc(e.target.value); setSelMat(disc[e.target.value]?.[0] ?? '') }}
              className="w-full bg-surface2 border border-border rounded-sm px-3 py-2.5 text-sm text-text focus:outline-none focus:border-primary"
            >
              {discNames.map(d => <option key={d} value={d}>{discOptionLabel(d)}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-widest text-muted">Matéria</label>
            <select
              value={selMat}
              onChange={e => setSelMat(e.target.value)}
              disabled={!selDisc}
              className="w-full bg-surface2 border border-border rounded-sm px-3 py-2.5 text-sm text-text focus:outline-none focus:border-primary disabled:opacity-40"
            >
              {mats.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-widest text-muted">Conceito / Termo</label>
          <input
            value={titulo}
            onChange={e => setTitulo(e.target.value)}
            placeholder="Ex: Princípio da Legalidade, Habeas Corpus, …"
            className="w-full bg-surface2 border border-border rounded-sm px-3 py-2.5 text-sm text-text focus:outline-none focus:border-primary"
            required
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-widest text-muted">Definição / Conteúdo</label>
          <textarea
            value={conteudo}
            onChange={e => setConteudo(e.target.value)}
            rows={5}
            placeholder="Escreva a definição, explicação, fórmula ou qualquer conteúdo que precise memorizar…"
            className="w-full bg-surface2 border border-border rounded-sm px-3 py-2.5 text-sm text-text focus:outline-none focus:border-primary resize-none"
            required
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={!valid}
            className="px-6 py-2.5 bg-gradient-to-r from-primary2 to-primary text-white font-bold text-sm rounded-sm hover:opacity-90 disabled:opacity-40 transition-opacity"
          >
            Salvar Conceito
          </button>
          {saved && <span className="text-success text-sm font-semibold animate-pulse">✓ Salvo!</span>}
          {fromErro && (
            <button type="button" onClick={() => navigate('/historico', { state: { sub: 'questoes' } })}
              className="text-[12px] font-bold text-primary hover:underline">
              ← Voltar ao caderno de erros
            </button>
          )}
        </div>
      </form>
    </div>
  )
}

// ── Root ──────────────────────────────────────────────────────────────────────

export function Conceitos() {
  const conceitos = useStore(s => s.conceitos)
  // O painel pode abrir direto numa aba (ex.: "Revisar N conceitos")
  const navState   = useLocation().state as { tab?: Tab; prefill?: ConceitoPrefill } | null
  const initialTab = navState?.tab
  const prefill    = navState?.prefill
  const [tab, setTab] = useState<Tab>(initialTab ?? 'novo')
  const due = dueCount(conceitos)

  const tabs: { id: Tab; label: string; badge?: number }[] = [
    { id: 'novo',     label: '＋ Novo' },
    { id: 'materias', label: '📚 Por Matéria' },
    { id: 'revisar',  label: '🔄 Revisar', badge: due },
  ]

  return (
    <div className="space-y-4">
      <div className="flex gap-2 border-b border-border pb-3">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-sm text-[13px] font-semibold transition-all ${
              tab === t.id
                ? 'bg-gradient-to-r from-primary2 to-primary text-white'
                : 'text-muted hover:bg-surface2 hover:text-text'
            }`}
          >
            {t.label}
            {t.badge !== undefined && t.badge > 0 && (
              <span className={`text-[10px] font-black px-1.5 py-0.5 rounded-full ${
                tab === t.id ? 'bg-white/20' : 'bg-warning/20 text-warning'
              }`}>{t.badge}</span>
            )}
          </button>
        ))}
      </div>

      {tab === 'materias' && <TabMaterias />}
      {tab === 'revisar'  && <TabRevisar />}
      {tab === 'novo'     && <TabNovo key={prefill?.questaoId ?? 'novo'} prefill={prefill} />}
    </div>
  )
}
