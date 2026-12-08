// Selo de abrangência entre concursos (ex.: COMUM SEFAZ + TJDFT).
export interface TTag {
  kind: 'comum' | 'exclusivo' | 'parcial'
  text: string
}

export interface TNode {
  id: string
  label: string
  disc?: string
  mat?: string
  icon?: string
  tag?: TTag
  children?: TNode[]
}

export interface NodeStats {
  count: number
  acc: number
}

export interface Pos {
  x: number
  y: number
}