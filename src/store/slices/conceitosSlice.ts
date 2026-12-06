import { type StateCreator } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { Conceito } from '@/types'
import type { AppState } from '../types'
import { toast } from '../toastStore'
import { BACEN_MAT_LEVELS } from '@/lib/skillTreeBacen'

export type ConceitosSlice = Pick<AppState,
  'conceitos' | 'addConceito' | 'updateConceito' | 'removeConceito' | 'matLevels' | 'setMatLevel'
>

export const createConceitosSlice: StateCreator<AppState, [], [], ConceitosSlice> = (set, get) => ({
  conceitos: [],
  matLevels: {},

  // Define (ou remove, com null) o nível de uma matéria. O mapa inteiro é salvo
  // numa linha por usuário em mat_levels, no mesmo padrão de bancas/disciplines.
  setMatLevel: (disc, mat, level) => {
    const prev = get().matLevels
    const discLevels = { ...(prev[disc] ?? {}) }
    // Matéria com nível padrão no código precisa de 0 para "sem nível" persistir.
    if (level === null) {
      if (BACEN_MAT_LEVELS[disc]?.[mat]) discLevels[mat] = 0
      else delete discLevels[mat]
    } else discLevels[mat] = level
    const next = { ...prev, [disc]: discLevels }
    if (Object.keys(discLevels).length === 0) delete next[disc]
    set({ matLevels: next })

    const { userId } = get()
    if (!userId) return
    supabase.from('mat_levels').upsert({ user_id: userId, data: next }).then(({ error }) => {
      if (error) {
        set({ matLevels: prev })
        toast.error('Erro ao salvar nível da matéria.')
      }
    })
  },

  addConceito: (c: Conceito) => {
    set(s => ({ conceitos: [c, ...s.conceitos] }))
    const { userId } = get()
    if (userId) {
      supabase.from('conceitos').insert({ ...c, user_id: userId }).then(({ error }) => {
        if (error) {
          set(s => ({ conceitos: s.conceitos.filter(x => x.id !== c.id) }))
          toast.error('Erro ao salvar conceito.')
        }
      })
    }
  },

  updateConceito: (id, updates) => {
    const prev = get().conceitos
    set(s => ({ conceitos: s.conceitos.map(c => c.id === id ? { ...c, ...updates } : c) }))
    supabase.from('conceitos').update(updates).eq('id', id).then(({ error }) => {
      if (error) {
        set({ conceitos: prev })
        toast.error('Erro ao atualizar conceito.')
      }
    })
  },

  removeConceito: (id) => {
    const prev = get().conceitos
    set(s => ({ conceitos: s.conceitos.filter(c => c.id !== id) }))
    supabase.from('conceitos').delete().eq('id', id).then(({ error }) => {
      if (error) {
        set({ conceitos: prev })
        toast.error('Erro ao remover conceito.')
      }
    })
  },
})
