import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

// Grupos de estudo (scripts/sql/grupos.sql). Cada usuário está em um grupo;
// ranking, títulos, feed e perfis mostram só quem é do mesmo grupo.

export interface MyGroup {
  id:       string
  name:     string
  code:     string
  is_owner: boolean
  members:  number
}

/** Convite pendente: vem do link #/convite/CODIGO e espera o login/cadastro. */
const INVITE_KEY = 'akat:invite'
const INVITE_RE  = /^#\/convite\/([A-Za-z0-9]{4,12})/

// Lido ao carregar o módulo, antes do roteador mexer na URL
if (typeof window !== 'undefined') {
  const m = window.location.hash.match(INVITE_RE)
  if (m) localStorage.setItem(INVITE_KEY, m[1].toUpperCase())
}

export const pendingInvite = () => localStorage.getItem(INVITE_KEY)
export const clearInvite   = () => localStorage.removeItem(INVITE_KEY)

export const inviteLink = (code: string) => `${window.location.origin}/#/convite/${code}`

export const whatsappInvite = (g: Pick<MyGroup, 'name' | 'code'>) =>
  `https://wa.me/?text=${encodeURIComponent(
    `Bora estudar junto? Entra no meu grupo "${g.name}" no AkatPosse: ranking, sequência e reações com as questões que a gente já resolve no QConcursos e no Gran. É grátis!\n\n${inviteLink(g.code)}`,
  )}`

/** Mensagem amigável para os erros das funções de grupo. */
export function groupError(e: { message?: string; code?: string } | null): string {
  const msg = e?.message ?? ''
  if (/codigo_invalido/.test(msg)) return 'Código não encontrado. Confira as letras e tente de novo.'
  if (/so_o_dono/.test(msg))       return 'Só quem criou o grupo pode mudar o nome.'
  if (e?.code === '23514')         return 'O nome do grupo precisa ter de 2 a 40 caracteres.'
  if (e?.code === 'PGRST202')      return 'Os grupos ainda não foram ativados no banco (scripts/sql/grupos.sql).'
  return 'Não foi possível concluir agora. Tente de novo.'
}

export async function groupNameByCode(code: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('group_name_by_code', { p_code: code })
  return error ? null : (data as string | null)
}

export async function createGroup(name: string) {
  const { data, error } = await supabase.rpc('create_group', { p_name: name })
  return { group: (data ?? null) as MyGroup | null, error: error ? groupError(error) : null }
}

export async function joinGroup(code: string) {
  const { data, error } = await supabase.rpc('join_group', { p_code: code })
  return { group: (data ?? null) as MyGroup | null, error: error ? groupError(error) : null }
}

export async function renameGroup(name: string) {
  const { data, error } = await supabase.rpc('rename_group', { p_name: name })
  return { group: (data ?? null) as MyGroup | null, error: error ? groupError(error) : null }
}

/**
 * Grupo do usuário logado. `group` é undefined enquanto carrega, null se ainda
 * não está em nenhum. `unavailable` = SQL de grupos ainda não rodado.
 */
export function useMyGroup(userId: string | null) {
  const [group, setGroup] = useState<MyGroup | null | undefined>(undefined)
  const [unavailable, setUnavailable] = useState(false)

  const reload = useCallback(async () => {
    if (!userId) { setGroup(undefined); return }
    const { data, error } = await supabase.rpc('get_my_group')
    if (error) {
      setUnavailable(error.code === 'PGRST202')
      setGroup(null)
      return
    }
    setUnavailable(false)
    setGroup((data ?? null) as MyGroup | null)
  }, [userId])

  useEffect(() => { reload() }, [reload])

  return { group, setGroup, unavailable, reload }
}
