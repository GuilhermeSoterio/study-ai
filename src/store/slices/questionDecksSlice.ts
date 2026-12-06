import { type StateCreator } from 'zustand'
import { supabase } from '@/lib/supabase'
import type { QuestionDeck } from '@/types'
import type { AppState } from '../types'
import { toast } from '../toastStore'

export type QuestionDecksSlice = Pick<AppState,
  | 'questionDecks'
  | 'addQuestionDeck' | 'updateQuestionDeck' | 'removeQuestionDeck'
>

export const createQuestionDecksSlice: StateCreator<AppState, [], [], QuestionDecksSlice> = (set, get) => ({
  questionDecks: [],

  addQuestionDeck: (deck: QuestionDeck) => {
    set(s => ({ questionDecks: [deck, ...s.questionDecks] }))
    const { userId } = get()
    if (userId) {
      supabase.from('question_decks').insert({ ...deck, user_id: userId }).then(({ error }) => {
        if (error) {
          set(s => ({ questionDecks: s.questionDecks.filter(x => x.id !== deck.id) }))
          toast.error('Erro ao criar deck de questões. Tente novamente.')
        }
      })
    }
  },

  updateQuestionDeck: (id: string, updates: Partial<QuestionDeck>) => {
    const prev = get().questionDecks
    set(s => ({
      questionDecks: s.questionDecks.map(d => d.id === id ? { ...d, ...updates } : d),
    }))
    supabase.from('question_decks').update(updates).eq('id', id).then(({ error }) => {
      if (error) {
        set({ questionDecks: prev })
        toast.error('Erro ao atualizar deck de questões.')
      }
    })
  },

  removeQuestionDeck: (id: string) => {
    const prev = get().questionDecks
    set(s => ({ questionDecks: s.questionDecks.filter(d => d.id !== id) }))
    supabase.from('question_decks').delete().eq('id', id).then(({ error }) => {
      if (error) {
        set({ questionDecks: prev })
        toast.error('Erro ao excluir deck de questões.')
      }
    })
  },
})
