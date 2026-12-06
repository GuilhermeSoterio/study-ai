import { useMemo, useState } from 'react'
import { useStore } from '@/store'
import type { QuestionDeck, QuizQuestion } from '@/types'

const LETTER = (i: number) => String.fromCharCode(65 + i) // 0 -> A

// Rótulo de uma opção no feedback/relatório: V/F mostra só o texto (Certo/Errado), sem letra A/B.
const optLabel = (q: QuizQuestion, i: number) =>
  q.type === 'boolean' ? q.options[i] : `${LETTER(i)}) ${q.options[i]}`

interface Answer {
  question: QuizQuestion
  selected: number
  correct: boolean
}

export function QuestionQuiz({ deck, onExit }: { deck: QuestionDeck; onExit: () => void }) {
  const updateQuestionDeck = useStore(s => s.updateQuestionDeck)

  // Fila fixa por sessão de resolução (ordem original do deck).
  const questions = useMemo(() => deck.questions, [deck])

  const [idx, setIdx] = useState(0)
  const [selected, setSelected] = useState<number | null>(null) // alternativa clicada (trava ao responder)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [finished, setFinished] = useState(false)

  // Anotações editáveis por questão (id → texto). Escondidas por padrão ao resolver.
  const [showNote, setShowNote] = useState(false)
  const [noteMap, setNoteMap] = useState<Record<string, string>>(
    () => Object.fromEntries(deck.questions.map(q => [q.id, q.note ?? ''])),
  )

  const total = questions.length
  const current = questions[idx]
  const score = answers.filter(a => a.correct).length

  // Persiste a anotação da questão informada no deck, só se mudou.
  function flushNote(q: QuizQuestion | undefined) {
    if (!q) return
    const text = (noteMap[q.id] ?? '').trim()
    if (text === (q.note ?? '')) return
    const nextQuestions = questions.map(x =>
      x.id === q.id ? { ...x, note: text || undefined } : x,
    )
    updateQuestionDeck(deck.id, { questions: nextQuestions })
  }

  function handleExit() {
    flushNote(current)
    onExit()
  }

  if (total === 0) {
    return (
      <div className="max-w-2xl mx-auto bg-surface border border-border rounded-card p-10 text-center space-y-4">
        <div className="text-4xl">🤔</div>
        <div className="text-base text-muted">Este deck não tem questões.</div>
        <button onClick={onExit} className="px-5 py-2.5 border border-border text-muted text-sm rounded-sm hover:text-text transition-colors">
          ← Voltar
        </button>
      </div>
    )
  }

  function handleSelect(optionIdx: number) {
    if (selected !== null) return // já respondeu esta questão
    setSelected(optionIdx)
    setAnswers(prev => [...prev, {
      question: current,
      selected: optionIdx,
      correct: optionIdx === current.correct,
    }])
  }

  function handleNext() {
    flushNote(current)
    setShowNote(false) // esconde a anotação ao trocar de questão (não vaza a cola)
    if (idx + 1 >= total) {
      const finalScore = answers.filter(a => a.correct).length
      // Preserva as anotações já editadas junto com o resultado final.
      const nextQuestions = questions.map(x => {
        const text = (noteMap[x.id] ?? '').trim()
        return { ...x, note: text || undefined }
      })
      updateQuestionDeck(deck.id, {
        questions: nextQuestions,
        last_score: finalScore,
        last_total: total,
        last_taken_at: Date.now(),
      })
      setFinished(true)
    } else {
      setIdx(i => i + 1)
      setSelected(null)
    }
  }

  function handleRestart() {
    setIdx(0)
    setSelected(null)
    setAnswers([])
    setFinished(false)
    setShowNote(false)
  }

  // ── RELATÓRIO FINAL ──
  if (finished) {
    const pct = Math.round((score / total) * 100)
    const wrong = answers.filter(a => !a.correct)
    const color = pct >= 80 ? 'text-success' : pct >= 60 ? 'text-warning' : 'text-danger'

    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="bg-surface border border-border rounded-card p-8 text-center space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-widest text-muted">Resultado — {deck.name}</div>
          <div className={`text-5xl font-black ${color}`}>{score}/{total}</div>
          <div className={`text-lg font-bold ${color}`}>{pct}% de acerto</div>
        </div>

        {wrong.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-widest text-muted">
              Você errou {wrong.length} questã{wrong.length !== 1 ? 'es' : 'o'}
            </div>
            {wrong.map((a, i) => (
              <div key={i} className="bg-surface border border-border rounded-sm px-4 py-3 space-y-1.5">
                <div className="text-[13px] text-text">{a.question.question}</div>
                <div className="text-[12px] text-danger">
                  ✗ Sua resposta: {optLabel(a.question, a.selected)}
                </div>
                <div className="text-[12px] text-success">
                  ✓ Correta: {optLabel(a.question, a.question.correct)}
                </div>
              </div>
            ))}
          </div>
        )}

        {wrong.length === 0 && (
          <div className="bg-success/10 border border-success/30 rounded-sm px-4 py-3 text-center text-[13px] font-bold text-success">
            🎯 Gabaritou! Todas as questões corretas.
          </div>
        )}

        <div className="flex gap-3 justify-center pt-1">
          <button
            onClick={handleRestart}
            className="px-6 py-2.5 bg-primary text-white font-bold text-sm rounded-sm hover:opacity-90 transition-opacity"
          >
            Refazer
          </button>
          <button
            onClick={onExit}
            className="px-5 py-2.5 border border-border text-muted text-sm rounded-sm hover:text-text transition-colors"
          >
            Voltar aos decks
          </button>
        </div>
      </div>
    )
  }

  // ── RESOLUÇÃO ──
  const answered = selected !== null
  const isCorrect = answered && selected === current.correct
  const hasNote = (noteMap[current.id] ?? '').trim().length > 0

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* Cabeçalho + progresso */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold text-text">{deck.name}</div>
          <div className="text-[11px] text-muted">{deck.disc}{deck.mat ? ` · ${deck.mat}` : ''}</div>
        </div>
        <button onClick={handleExit} className="text-[12px] text-muted hover:text-text transition-colors shrink-0">
          Sair ✕
        </button>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] text-muted">
          <span>Questão {idx + 1} de {total}</span>
          <span>Acertos: {score}</span>
        </div>
        <div className="h-1.5 bg-surface2 rounded-full overflow-hidden">
          <div className="h-full bg-primary transition-all" style={{ width: `${((idx + (answered ? 1 : 0)) / total) * 100}%` }} />
        </div>
      </div>

      {/* Enunciado */}
      <div className="bg-surface border border-border rounded-card p-5">
        <div className="text-[15px] text-text leading-relaxed whitespace-pre-wrap">{current.question}</div>
      </div>

      {/* Alternativas */}
      {current.type === 'boolean' ? (
        // Certo/Errado: dois botões lado a lado, sem letras A/B.
        <div className="grid grid-cols-2 gap-2">
          {current.options.map((opt, i) => {
            const isSel = selected === i
            const isRight = i === current.correct
            let cls = 'border-border bg-surface hover:bg-surface2 text-text'
            if (answered) {
              if (isRight) cls = 'border-success/50 bg-success/10 text-text'
              else if (isSel) cls = 'border-danger/50 bg-danger/10 text-text'
              else cls = 'border-border bg-surface text-muted opacity-70'
            }
            return (
              <button
                key={i}
                onClick={() => handleSelect(i)}
                disabled={answered}
                className={`flex items-center justify-center gap-2 px-4 py-4 rounded-sm border font-bold text-[15px] transition-all ${cls} ${answered ? 'cursor-default' : 'cursor-pointer'}`}
              >
                <span>{opt}</span>
                {answered && isRight && <span className="text-success shrink-0">✓</span>}
                {answered && isSel && !isRight && <span className="text-danger shrink-0">✗</span>}
              </button>
            )
          })}
        </div>
      ) : (
        <div className="space-y-2">
          {current.options.map((opt, i) => {
            const isSel = selected === i
            const isRight = i === current.correct
            let cls = 'border-border bg-surface hover:bg-surface2 text-text'
            if (answered) {
              if (isRight) cls = 'border-success/50 bg-success/10 text-text'
              else if (isSel) cls = 'border-danger/50 bg-danger/10 text-text'
              else cls = 'border-border bg-surface text-muted opacity-70'
            }
            return (
              <button
                key={i}
                onClick={() => handleSelect(i)}
                disabled={answered}
                className={`w-full text-left flex items-start gap-3 px-4 py-3 rounded-sm border transition-all ${cls} ${answered ? 'cursor-default' : 'cursor-pointer'}`}
              >
                <span className="text-[12px] font-black w-5 shrink-0 mt-0.5">{LETTER(i)}</span>
                <span className="flex-1 text-[14px]">{opt}</span>
                {answered && isRight && <span className="text-success font-bold shrink-0">✓</span>}
                {answered && isSel && !isRight && <span className="text-danger font-bold shrink-0">✗</span>}
              </button>
            )
          })}
        </div>
      )}

      {/* Anotação (escondida por padrão — pode conter a cola) */}
      <div className="space-y-2">
        <button
          onClick={() => setShowNote(v => !v)}
          className="flex items-center gap-1.5 text-[12px] font-semibold text-muted hover:text-text transition-colors"
        >
          <span>📝 Anotação</span>
          {hasNote && !showNote && <span className="text-primary" title="Há anotação escrita">●</span>}
          <span className="text-dim">{showNote ? '▲' : '▼'}</span>
        </button>
        {showNote && (
          <textarea
            value={noteMap[current.id] ?? ''}
            onChange={e => setNoteMap(m => ({ ...m, [current.id]: e.target.value }))}
            onBlur={() => flushNote(current)}
            rows={4}
            placeholder="Escreva sua anotação, teoria ou cola sobre esta questão…"
            className="w-full bg-surface2 border border-border rounded-sm px-3 py-2.5 text-[13px] text-text focus:outline-none focus:border-primary2 resize-y"
          />
        )}
      </div>

      {/* Feedback imediato + próxima */}
      {answered && (
        <div className="flex items-center justify-between gap-3 pt-1">
          <div className={`text-[13px] font-bold ${isCorrect ? 'text-success' : 'text-danger'}`}>
            {isCorrect
              ? '✓ Correto!'
              : `✗ Errado — resposta certa: ${current.type === 'boolean' ? current.options[current.correct] : LETTER(current.correct)}`}
          </div>
          <button
            onClick={handleNext}
            className="px-6 py-2.5 bg-primary text-white font-bold text-sm rounded-sm hover:opacity-90 transition-opacity shrink-0"
          >
            {idx + 1 >= total ? 'Ver resultado →' : 'Próxima →'}
          </button>
        </div>
      )}
    </div>
  )
}
