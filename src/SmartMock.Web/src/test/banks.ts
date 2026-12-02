/* Pretend banks and questions for the pretend API. It keeps what it's sent, as the real one does. */
import type { BankSummary } from '../api/banks'
import type { Question, QuestionInput } from '../api/questions'

export type BankStore = { banks: BankSummary[]; questions: Question[] }

export const aBank = (id: number, name: string, more: Partial<BankSummary> = {}): BankSummary => ({
  id,
  name,
  hue: 0,
  readyCount: 0,
  draftCount: 0,
  bestPercent: null,
  isShared: false,
  copiedFrom: null,
  createdAt: '2026-12-01T00:00:00Z',
  ...more,
})

export const aQuestion = (id: number, bankId: number, more: Partial<Question> = {}): Question => ({
  id,
  bankId,
  format: 'objective',
  prompt: 'Who became the first President of the Philippines in 1899?',
  answer: 'Emilio Aguinaldo',
  items: [],
  wrongOptions: ['José Rizal', 'Andres Bonifacio', 'Apolinario Mabini'],
  acceptedAnswers: [],
  explanation: null,
  checkExplanation: false,
  status: 'ready',
  origin: 'manual',
  rule: null,
  score: null,
  language: null,
  sourceExcerpt: null,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  canBeMultipleChoice: true,
  ...more,
})

type Reply = { status: number; body?: unknown }

const notFound: Reply = { status: 404, body: { status: 404, code: 'not_found' } }

function counted(store: BankStore, bank: BankSummary): BankSummary {
  const questions = store.questions.filter((q) => q.bankId === bank.id)
  const ready = questions.filter((q) => q.status === 'ready').length
  return { ...bank, readyCount: ready, draftCount: questions.length - ready }
}

function written(input: QuestionInput) {
  return {
    ...input,
    answer: input.format === 'enumeration' ? input.items.join('; ') : input.answer,
    explanation: input.explanation || null,
    canBeMultipleChoice: input.format === 'objective' && input.wrongOptions.length === 3,
  }
}

/** The reply to a bank or question call, or null for any other call. */
export function bankReply(store: BankStore, method: string, path: string, body: unknown): Reply | null {
  const nextId = () => Math.max(0, ...store.banks.map((b) => b.id), ...store.questions.map((q) => q.id)) + 1
  const name = () => (body as { name: string }).name

  if (path === '/api/banks') {
    if (method === 'GET') return { status: 200, body: store.banks.map((b) => counted(store, b)) }
    const bank = aBank(nextId(), name(), { hue: store.banks.length % 5 })
    store.banks.unshift(bank)
    return { status: 201, body: bank }
  }

  const oneBank = /^\/api\/banks\/(\d+)(\/questions)?$/.exec(path)
  if (oneBank) {
    const bank = store.banks.find((b) => b.id === Number(oneBank[1]))
    if (!bank) return notFound
    if (oneBank[2]) {
      if (method === 'GET') return { status: 200, body: store.questions.filter((q) => q.bankId === bank.id) }
      const question = aQuestion(nextId(), bank.id, written(body as QuestionInput))
      store.questions.unshift(question)
      return { status: 201, body: question }
    }
    if (method === 'DELETE') {
      store.banks = store.banks.filter((b) => b !== bank)
      store.questions = store.questions.filter((q) => q.bankId !== bank.id)
      return { status: 204 }
    }
    if (method === 'PATCH') bank.name = name()
    return { status: 200, body: { ...counted(store, bank), share: null } }
  }

  const markAll = /^\/api\/banks\/(\d+)\/questions\/mark-all-ready$/.exec(path)
  if (markAll) {
    if (!store.banks.some((b) => b.id === Number(markAll[1]))) return notFound
    const drafts = store.questions.filter((q) => q.bankId === Number(markAll[1]) && q.status === 'draft')
    store.questions = store.questions.map((q) => (drafts.includes(q) ? { ...q, status: 'ready' } : q))
    return { status: 200, body: { updated: drafts.length } }
  }

  const oneStatus = /^\/api\/questions\/(\d+)\/status$/.exec(path)
  if (oneStatus) {
    const index = store.questions.findIndex((q) => q.id === Number(oneStatus[1]))
    if (index < 0) return notFound
    store.questions[index] = { ...store.questions[index], status: (body as { status: Question['status'] }).status }
    return { status: 200, body: store.questions[index] }
  }

  const oneQuestion = /^\/api\/questions\/(\d+)$/.exec(path)
  if (oneQuestion) {
    const index = store.questions.findIndex((q) => q.id === Number(oneQuestion[1]))
    if (index < 0) return notFound
    if (method === 'DELETE') {
      store.questions.splice(index, 1)
      return { status: 204 }
    }
    store.questions[index] = { ...store.questions[index], ...written(body as QuestionInput) }
    return { status: 200, body: store.questions[index] }
  }

  return null
}
