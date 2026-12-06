import { useState } from 'react'
import { useStore } from '@/store'
import type { QuestionDeck } from '@/types'
import { QuestionDeckBank } from './QuestionDeckBank'
import { QuestionDeckCreate } from './QuestionDeckCreate'
import { QuestionQuiz } from './QuestionQuiz'

type Section = 'decks' | 'create'

export function QuestionDecks() {
  const decks = useStore(s => s.questionDecks)
  const [section, setSection] = useState<Section>('decks')
  const [solving, setSolving] = useState<QuestionDeck | null>(null)

  // Modo resolução ocupa a tela inteira do container.
  if (solving) {
    // Reidrata a partir do store para pegar o último resultado após updateQuestionDeck.
    const fresh = decks.find(d => d.id === solving.id) ?? solving
    return <QuestionQuiz deck={fresh} onExit={() => { setSolving(null); setSection('decks') }} />
  }

  const tabs: { id: Section; label: string }[] = [
    { id: 'decks',  label: `📚 Decks (${decks.length})` },
    { id: 'create', label: '＋ Criar' },
  ]

  return (
    <div className="space-y-4">
      <div className="mb-1">
        <h2 className="text-base font-bold text-text">Questões</h2>
        <p className="text-[11px] text-muted">Monte decks de múltipla escolha e resolva como um quiz</p>
      </div>

      {/* Sub-nav */}
      <div className="flex gap-2 border-b border-border pb-3">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setSection(tab.id)}
            className={`shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-sm text-[13px] font-semibold transition-all ${
              section === tab.id
                ? 'bg-primary text-white'
                : 'text-muted hover:bg-surface2 hover:text-text'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {section === 'decks' && (
        <QuestionDeckBank
          onSolve={deck => setSolving(deck)}
          onCreate={() => setSection('create')}
        />
      )}
      {section === 'create' && (
        <QuestionDeckCreate onViewDecks={() => setSection('decks')} />
      )}
    </div>
  )
}
