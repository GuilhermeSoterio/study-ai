import { useState } from 'react'
import { useStore } from '@/store'
import type { QuizQuestion } from '@/types'
import { discOptionLabel } from '@/lib/skillTreeSefaz'

interface ParseError {
  message: string
  detail?: string
}

const EXAMPLE = `[
  {
    "question": "Qual princípio veda o tratamento desigual entre contribuintes?",
    "options": ["Legalidade", "Isonomia", "Anterioridade", "Irretroatividade"],
    "correct_options": [1],
    "note": "Opcional: teoria/cola desta questão"
  },
  {
    "question": "O Brasil é uma república federativa.",
    "answer": true
  }
]`

const VF_OPTIONS = ['Certo', 'Errado'] as const

/** Interpreta o campo `answer` de uma questão V/F. Retorna true (Certo), false (Errado) ou null. */
function parseAnswer(raw: unknown): boolean | null {
  if (typeof raw === 'boolean') return raw
  if (typeof raw === 'string') {
    const v = raw.trim().toLowerCase()
    if (['certo', 'verdadeiro', 'v', 'c', 'true'].includes(v)) return true
    if (['errado', 'falso', 'f', 'e', 'false'].includes(v)) return false
  }
  return null
}

/** Aceita um array `[{question, options, correct_options}]` ou `{ questions: [...] }`. */
function parseQuestions(rawText: string): QuizQuestion[] | ParseError {
  let data: unknown
  try {
    data = JSON.parse(rawText)
  } catch {
    return { message: 'JSON inválido', detail: 'Verifique se o texto colado é um JSON bem formado.' }
  }

  // Aceita array direto ou objeto com campo "questions"
  let list: unknown = data
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const obj = data as Record<string, unknown>
    if (Array.isArray(obj.questions)) list = obj.questions
    else return { message: 'Estrutura inválida', detail: 'Cole um array de questões ou um objeto com o campo "questions".' }
  }

  if (!Array.isArray(list) || list.length === 0) {
    return { message: 'Sem questões', detail: 'O JSON deve conter pelo menos uma questão.' }
  }

  const questions: QuizQuestion[] = []
  for (let i = 0; i < list.length; i++) {
    const raw = list[i] as Record<string, unknown>
    const n = i + 1
    if (typeof raw !== 'object' || raw === null) {
      return { message: `Questão ${n} inválida`, detail: 'Cada item deve ser um objeto.' }
    }

    if (!raw.question || typeof raw.question !== 'string' || !raw.question.trim()) {
      return { message: `Questão ${n}: campo "question" ausente ou vazio`, detail: 'Cada questão precisa de um enunciado (question).' }
    }

    const note = typeof raw.note === 'string' && raw.note.trim() ? raw.note.trim() : undefined

    // ── Verdadeiro/Falso (Certo/Errado): detectada pelo campo "answer" ou type "vf"/"boolean" ──
    const isVF = 'answer' in raw || raw.type === 'vf' || raw.type === 'boolean'
    if (isVF) {
      const ans = parseAnswer(raw.answer)
      if (ans === null) {
        return {
          message: `Questão ${n}: "answer" inválido`,
          detail: 'Questão V/F precisa de "answer": true (Certo) ou false (Errado).',
        }
      }
      questions.push({
        id: crypto.randomUUID(),
        type: 'boolean',
        question: raw.question.trim(),
        options: [...VF_OPTIONS],
        correct: ans ? 0 : 1,
        note,
      })
      continue
    }

    if (!Array.isArray(raw.options) || raw.options.length < 2) {
      return { message: `Questão ${n}: "options" inválido`, detail: 'Cada questão precisa de pelo menos 2 alternativas (options).' }
    }
    const options = raw.options.map(o => String(o))
    if (options.some(o => !o.trim())) {
      return { message: `Questão ${n}: alternativa vazia`, detail: 'Nenhuma alternativa pode ser vazia.' }
    }

    // Aceita correct_options: [idx] (recomendado) ou correct: idx
    let correct: number | undefined
    if (Array.isArray(raw.correct_options)) {
      if (raw.correct_options.length !== 1) {
        return { message: `Questão ${n}: correct_options deve ter 1 índice`, detail: 'Cada questão tem exatamente 1 alternativa correta.' }
      }
      correct = Number(raw.correct_options[0])
    } else if (typeof raw.correct === 'number') {
      correct = raw.correct
    }

    if (correct === undefined || !Number.isInteger(correct) || correct < 0 || correct >= options.length) {
      return {
        message: `Questão ${n}: gabarito inválido`,
        detail: `correct_options deve ser um índice entre 0 e ${options.length - 1} (0 = primeira alternativa).`,
      }
    }

    questions.push({
      id: crypto.randomUUID(),
      type: 'multiple',
      question: raw.question.trim(),
      options,
      correct,
      note,
    })
  }

  return questions
}

type Step = 'input' | 'preview' | 'done'

export function QuestionDeckCreate({ onViewDecks }: { onViewDecks: () => void }) {
  const disc = useStore(s => s.disc)
  const addQuestionDeck = useStore(s => s.addQuestionDeck)
  const userId = useStore(s => s.userId)

  const discNames = Object.keys(disc)

  const [step, setStep] = useState<Step>('input')
  const [name, setName] = useState('')
  const [selectedDisc, setSelectedDisc] = useState(discNames[0] ?? '')
  const [mat, setMat] = useState('')
  const [raw, setRaw] = useState('')
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [error, setError] = useState<ParseError | null>(null)
  const [imported, setImported] = useState(0)

  const mats = disc[selectedDisc] ?? []

  function handleAnalyze() {
    setError(null)
    if (!name.trim()) {
      setError({ message: 'Dê um nome ao deck', detail: 'Ex: "Simulado Direito Constitucional".' })
      return
    }
    const result = parseQuestions(raw)
    if ('message' in result) {
      setError(result)
      setQuestions([])
    } else {
      setQuestions(result)
      setStep('preview')
    }
  }

  function handleImport() {
    if (!userId || questions.length === 0) return
    addQuestionDeck({
      id: crypto.randomUUID(),
      user_id: userId,
      ts: Date.now(),
      name: name.trim(),
      disc: selectedDisc,
      mat: mat || mats[0] || '',
      questions,
    })
    setImported(questions.length)
    setStep('done')
  }

  function handleReset() {
    setStep('input')
    setName('')
    setMat('')
    setRaw('')
    setQuestions([])
    setError(null)
    setImported(0)
  }

  // ── DONE ──
  if (step === 'done') {
    return (
      <div className="max-w-2xl mx-auto bg-surface border border-border rounded-card p-10 text-center space-y-4">
        <div className="text-5xl">✅</div>
        <div className="text-xl font-bold text-text">
          Deck criado com {imported} questã{imported !== 1 ? 'es' : 'o'}!
        </div>
        <div className="text-sm text-muted">
          O deck já está disponível na aba Decks, pronto para resolver.
        </div>
        <div className="flex gap-3 justify-center pt-2">
          <button
            onClick={onViewDecks}
            className="px-6 py-2.5 bg-primary text-white font-bold text-sm rounded-sm hover:opacity-90 transition-opacity"
          >
            Ver Decks →
          </button>
          <button
            onClick={handleReset}
            className="px-5 py-2.5 border border-border text-muted text-sm rounded-sm hover:text-text transition-colors"
          >
            Criar outro
          </button>
        </div>
      </div>
    )
  }

  // ── PREVIEW ──
  if (step === 'preview') {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="bg-surface border border-border rounded-card p-4 space-y-1">
          <div className="text-[11px] font-bold uppercase tracking-widest text-muted">Deck</div>
          <div className="text-base font-bold text-text">{name.trim()}</div>
          <div className="text-sm text-muted">{selectedDisc}{(mat || mats[0]) ? ` · ${mat || mats[0]}` : ''}</div>
        </div>

        <div className="text-[12px] font-bold text-text">Total: {questions.length} questões</div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-widest text-muted">Prévia</div>
          {questions.slice(0, 5).map((q, i) => (
            <div key={q.id} className="bg-surface border border-border rounded-sm px-3 py-2 space-y-1">
              <div className="text-[12px] text-text line-clamp-2">
                <span className="text-muted font-bold mr-1">{i + 1}.</span>{q.question}
              </div>
              <div className="text-[11px] text-dim">
                {q.type === 'boolean'
                  ? <>Certo/Errado · gabarito: {q.options[q.correct]}</>
                  : <>{q.options.length} alternativas · gabarito: {String.fromCharCode(65 + q.correct)}</>}
              </div>
            </div>
          ))}
          {questions.length > 5 && (
            <div className="text-[11px] text-dim px-1">+ {questions.length - 5} questões adicionais</div>
          )}
        </div>

        <div className="flex gap-3">
          <button
            onClick={handleImport}
            className="px-6 py-2.5 bg-primary text-white font-bold text-sm rounded-sm hover:opacity-90 transition-opacity"
          >
            Criar deck com {questions.length} questões
          </button>
          <button
            onClick={() => setStep('input')}
            className="px-5 py-2.5 border border-border text-muted text-sm rounded-sm hover:text-text transition-colors"
          >
            ← Voltar
          </button>
        </div>
      </div>
    )
  }

  // ── INPUT ──
  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="bg-surface border border-border rounded-card p-6 space-y-4">
        <div className="text-[11px] font-bold uppercase tracking-widest text-muted">
          Novo deck de questões
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-widest text-muted">Nome do deck</label>
          <input
            value={name}
            onChange={e => { setName(e.target.value); setError(null) }}
            placeholder="Ex: Simulado Direito Constitucional"
            className="w-full bg-surface2 border border-border rounded-sm px-3 py-2.5 text-sm text-text focus:outline-none focus:border-primary2"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-widest text-muted">Disciplina</label>
            <select
              value={selectedDisc}
              onChange={e => { setSelectedDisc(e.target.value); setMat('') }}
              className="w-full bg-surface2 border border-border rounded-sm px-3 py-2.5 text-sm text-text focus:outline-none focus:border-primary2"
            >
              {discNames.map(d => <option key={d} value={d}>{discOptionLabel(d)}</option>)}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-widest text-muted">Matéria</label>
            <select
              value={mat}
              onChange={e => setMat(e.target.value)}
              className="w-full bg-surface2 border border-border rounded-sm px-3 py-2.5 text-sm text-text focus:outline-none focus:border-primary2"
            >
              {mats.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
        </div>

        <div className="bg-surface2 border border-border/60 rounded-sm p-3 text-[11px] text-muted space-y-1">
          <div className="font-bold text-text mb-1">Formato esperado (JSON das questões):</div>
          <pre className="text-[10px] leading-relaxed overflow-x-auto">{EXAMPLE}</pre>
          <div className="text-dim pt-1">
            <code>correct_options</code> é o índice da alternativa correta (0 = primeira). Uma correta por questão.
            <br />Para <strong>Certo/Errado</strong>, use <code>answer</code> em vez de <code>options</code>: <code>true</code> = Certo, <code>false</code> = Errado.
            <br /><code>note</code> é opcional — anotação/teoria/cola, escondida por padrão ao resolver.
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-widest text-muted">Cole o JSON das questões</label>
          <textarea
            value={raw}
            onChange={e => { setRaw(e.target.value); setError(null) }}
            rows={12}
            placeholder='[ { "question": "...", "options": ["...", "..."], "correct_options": [0] } ]'
            className="w-full bg-surface2 border border-border rounded-sm px-3 py-2.5 text-[12px] font-mono text-text focus:outline-none focus:border-primary2 resize-y"
          />
        </div>

        {error && (
          <div className="bg-danger/10 border border-danger/30 rounded-sm px-4 py-3 space-y-1">
            <div className="text-[12px] font-bold text-danger">{error.message}</div>
            {error.detail && <div className="text-[11px] text-danger/80">{error.detail}</div>}
          </div>
        )}

        <button
          onClick={handleAnalyze}
          disabled={!raw.trim() || discNames.length === 0}
          className="px-6 py-2.5 bg-primary text-white font-bold text-sm rounded-sm hover:opacity-90 transition-opacity disabled:opacity-40"
        >
          Analisar JSON →
        </button>
      </div>
    </div>
  )
}
