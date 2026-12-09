import type { SessionStat, Flashcard } from '@/types'
import type { TNode, Pos, NodeStats } from './types'

// ── Clipboard ───────────────────────────────────────────────────────────────

/** Formata um flashcard para colar numa IA pedindo explicação. */
export function flashcardToText(card: Flashcard): string {
  const ctx = [card.disc, card.mat].filter(Boolean).join(' › ')
  return [
    'Explique esta questão de forma clara e didática:',
    '',
    `Pergunta: ${card.q}`,
    '',
    `Gabarito/Resposta: ${card.a}`,
    ctx ? `\nContexto: ${ctx}${card.banca ? ` · Banca: ${card.banca}` : ''}` : '',
  ].join('\n').trim()
}

/** Copia texto para a área de transferência, com fallback para navegadores antigos. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch { /* cai no fallback abaixo */ }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

// Returns 'YYYY-MM-DD' in local time (avoids UTC-offset bugs with toISOString)
// ── Dia de estudo ────────────────────────────────────────────────────────────
// O dia de estudo vira às 4h da manhã, não à meia-noite: quem estuda de
// madrugada continua contando para o dia anterior (meta, sequência, resumo).
export const STUDY_DAY_START_HOUR = 4

/** "Agora" deslocado para o dia de estudo: use no lugar de new Date() ao calcular dias. */
export function studyNow(): Date {
  return new Date(Date.now() - STUDY_DAY_START_HOUR * 3600000)
}

/** Dias consecutivos com estudo terminando hoje (ou ontem, se hoje ainda não estudou). */
export function currentStreakFrom(dates: Set<string>): number {
  const day = studyNow()
  if (!dates.has(localDate(day))) day.setDate(day.getDate() - 1)
  let n = 0
  while (dates.has(localDate(day))) { n++; day.setDate(day.getDate() - 1) }
  return n
}

/** YYYY-MM-DD local. Sem argumento, devolve o dia de estudo atual. */
export function localDate(d: Date = studyNow()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// ── Dimensions ────────────────────────────────────────────────────────────────
export const W = 134 // node width
export const H = 64 // node height
export const GAP_X = 52 // horizontal gap between levels
export const GAP_Y = 12 // vertical gap between siblings
export const PAD = 20 // canvas padding

// ── Layout Algorithm ──────────────────────────────────────────────────────────

/** Total pixel height required to render this subtree */
export function subtreeH(node: TNode): number {
  const ch = node.children ?? []
  if (!ch.length) return H
  return ch.reduce((sum, c) => sum + subtreeH(c) + GAP_Y, -GAP_Y)
}

/** Recursively assign positions. Returns the centerY of this node. */
export function placeNode(
  node: TNode,
  depth: number,
  yTop: number,
  positions: Map<string, Pos>,
): number {
  const x = PAD + depth * (W + GAP_X)
  const children = node.children ?? []

  if (!children.length) {
    positions.set(node.id, { x, y: yTop })
    return yTop + H / 2
  }

  const childCenters: number[] = []
  let y = yTop
  for (const child of children) {
    childCenters.push(placeNode(child, depth + 1, y, positions))
    y += subtreeH(child) + GAP_Y
  }

  const myCenterY = (childCenters[0] + childCenters[childCenters.length - 1]) / 2
  positions.set(node.id, { x, y: myCenterY - H / 2 })
  return myCenterY
}

export function collectEdges(node: TNode): { from: string; to: string }[] {
  return (node.children ?? []).flatMap(child => [
    { from: node.id, to: child.id },
    ...collectEdges(child),
  ])
}

export function treeDepth(node: TNode): number {
  if (!node.children?.length) return 0
  return 1 + Math.max(...node.children.map(treeDepth))
}

// ── Stats ─────────────────────────────────────────────────────────────────────

function calcStats(node: TNode, sessions: SessionStat[]): NodeStats {
  const filtered = sessions.filter(s => {
    if (!node.disc || s.disc !== node.disc) return false
    if (node.mat) return s.mat === node.mat
    return true
  })
  const count = filtered.reduce((s, r) => s + r.total, 0)
  const correct = filtered.reduce((s, r) => s + r.correct, 0)
  return { count, acc: count > 0 ? Math.round((correct / count) * 100) : 0 }
}

export function buildStatsMap(root: TNode, sessions: SessionStat[]): Map<string, NodeStats> {
  const map = new Map<string, NodeStats>()
  const walk = (n: TNode) => {
    map.set(n.id, calcStats(n, sessions))
    n.children?.forEach(walk)
  }
  walk(root)
  return map
}

// ── Bezier edge path ──────────────────────────────────────────────────────────

export function edgePath(from: Pos, to: Pos): string {
  const x1 = from.x + W; const y1 = from.y + H / 2
  const x2 = to.x; const y2 = to.y + H / 2
  const cx = (x2 - x1) * 0.45
  return `M ${x1} ${y1} C ${x1 + cx} ${y1} ${x2 - cx} ${y2} ${x2} ${y2}`
}