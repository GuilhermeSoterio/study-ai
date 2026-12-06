import { type StateCreator } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { AppState } from '../types'
import type { StatsReset } from '@/types'
import { localDate } from '@/lib/utils'
import { toast } from '../toastStore'

export type ResetsSlice = Pick<AppState, 'statsResets' | 'setStatsReset' | 'clearStatsReset'>

export const createResetsSlice: StateCreator<AppState, [], [], ResetsSlice> = (set, get) => ({
  statsResets: {},

  // Inicia (ou reinicia) o ciclo de uma matéria: a partir de hoje a taxa/medalha
  // passa a contar só as sessões desta data em diante. Histórico é preservado.
  setStatsReset: async (disc: string, mat: string) => {
    const { userId } = get()
    if (!userId) return

    const baseline_date = localDate()
    const id     = get().statsResets[mat]?.id ?? crypto.randomUUID()
    const record: StatsReset = { id, disc, mat, baseline_date }
    const prev   = get().statsResets

    set(s => ({ statsResets: { ...s.statsResets, [mat]: record } }))

    const { error } = await supabase.from('stats_resets').upsert(
      { id, user_id: userId, disc, mat, baseline_date },
      { onConflict: 'user_id,disc,mat' },
    )
    if (error) {
      set({ statsResets: prev })
      toast.error('Erro ao iniciar novo ciclo.')
      return
    }
    toast.success(`🎯 Novo ciclo iniciado em ${mat}.`)
  },

  // Desfaz o marco: a matéria volta a ser calculada desde o início (all-time).
  clearStatsReset: async (disc: string, mat: string) => {
    const { userId } = get()
    if (!userId) return

    const prev = get().statsResets
    const next = { ...prev }
    delete next[mat]
    set({ statsResets: next })

    const { error } = await supabase.from('stats_resets')
      .delete().eq('user_id', userId).eq('disc', disc).eq('mat', mat)
    if (error) {
      set({ statsResets: prev })
      toast.error('Erro ao desfazer o ciclo.')
    }
  },
})
