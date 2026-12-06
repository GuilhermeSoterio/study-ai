import { useStore } from '@/store'
import type { QuestionDeck } from '@/types'

export function QuestionDeckBank({
  onSolve,
  onCreate,
}: {
  onSolve: (deck: QuestionDeck) => void
  onCreate: () => void
}) {
  const decks = useStore(s => s.questionDecks)
  const removeQuestionDeck = useStore(s => s.removeQuestionDeck)

  if (decks.length === 0) {
    return (
      <div className="max-w-2xl mx-auto bg-surface border border-border rounded-card p-10 text-center space-y-4">
        <div className="text-4xl">📝</div>
        <div className="text-base text-muted">Nenhum deck de questões ainda.</div>
        <button
          onClick={onCreate}
          className="px-6 py-2.5 bg-primary text-white font-bold text-sm rounded-sm hover:opacity-90 transition-opacity"
        >
          ＋ Criar primeiro deck
        </button>
      </div>
    )
  }

  function handleDelete(deck: QuestionDeck) {
    if (confirm(`Excluir o deck "${deck.name}" e suas ${deck.questions.length} questões?`)) {
      removeQuestionDeck(deck.id)
    }
  }

  return (
    <div className="max-w-3xl mx-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
      {decks.map(deck => {
        const hasScore = deck.last_score != null && deck.last_total != null && deck.last_total > 0
        const pct = hasScore ? Math.round((deck.last_score! / deck.last_total!) * 100) : 0
        const scoreColor = pct >= 80 ? 'text-success' : pct >= 60 ? 'text-warning' : 'text-danger'
        return (
          <div key={deck.id} className="bg-surface border border-border rounded-card p-4 flex flex-col gap-3">
            <div className="space-y-1 min-w-0">
              <div className="text-[14px] font-bold text-text truncate">{deck.name}</div>
              <div className="text-[11px] text-muted truncate">
                {deck.disc}{deck.mat ? ` · ${deck.mat}` : ''}
              </div>
              <div className="text-[11px] text-dim">
                {deck.questions.length} questõe{deck.questions.length !== 1 ? 's' : ''}
                {hasScore && (
                  <> · último: <span className={scoreColor}>{deck.last_score}/{deck.last_total} ({pct}%)</span></>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 mt-auto">
              <button
                onClick={() => onSolve(deck)}
                disabled={deck.questions.length === 0}
                className="flex-1 px-4 py-2 bg-primary text-white font-bold text-[13px] rounded-sm hover:opacity-90 transition-opacity disabled:opacity-40"
              >
                ▶ Resolver
              </button>
              <button
                onClick={() => handleDelete(deck)}
                className="px-3 py-2 border border-border text-muted text-[13px] rounded-sm hover:text-danger hover:border-danger/50 transition-colors"
                title="Excluir deck"
              >
                🗑
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
