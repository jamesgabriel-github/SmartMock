/* Pretend banks and questions for the pretend API. It keeps what it's sent, as the real one does. */
import type { BankShare, BankSummary } from '../api/banks'
import type { Question, QuestionInput } from '../api/questions'

/** shares holds what's shared, by bank id. */
export type BankStore = { banks: BankSummary[]; questions: Question[]; shares: Record<number, BankShare> }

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
  importFlags: [],
  droppedOptions: [],
  sourceKind: null,
  sourceLabel: null,
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  canBeMultipleChoice: true,
  ...more,
})

const DAY_MS = 86_400_000

/** A code made some days ago, working for 30 days from then. */
export function aShare(code = 'K7QX4M2P', daysOld = 0, copiesCount = 0): BankShare {
  const since = Date.now() - daysOld * DAY_MS
  return {
    code,
    url: `https://smartmock.example/s/${code}`,
    since: new Date(since).toISOString(),
    expiresAt: new Date(since + 30 * DAY_MS).toISOString(),
    copiesCount,
  }
}

type Reply = { status: number; body?: unknown }

const notFound: Reply = { status: 404, body: { status: 404, code: 'not_found' } }

function counted(store: BankStore, bank: BankSummary): BankSummary {
  const questions = store.questions.filter((q) => q.bankId === bank.id)
  const ready = questions.filter((q) => q.status === 'ready').length
  return { ...bank, readyCount: ready, draftCount: questions.length - ready, isShared: bank.isShared || bank.id in store.shares }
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
    return { status: 200, body: { ...counted(store, bank), share: store.shares[bank.id] ?? null } }
  }

  const sharing = /^\/api\/banks\/(\d+)\/share(\/renew|\/extend)?$/.exec(path)
  if (sharing) {
    const bank = store.banks.find((b) => b.id === Number(sharing[1]))
    if (!bank) return notFound
    const share = store.shares[bank.id]
    if (method === 'DELETE') {
      delete store.shares[bank.id]
      return { status: 204 }
    }
    if (!sharing[2]) {
      if (!share && counted(store, bank).readyCount === 0) return { status: 409, body: { status: 409, code: 'share_no_ready' } }
      store.shares[bank.id] = share ?? aShare()
    } else {
      if (!share) return { status: 409, body: { status: 409, code: 'share_off' } }
      store.shares[bank.id] =
        sharing[2] === '/renew'
          ? aShare('M3NP7RST', 0, share.copiesCount)
          : { ...share, expiresAt: aShare().expiresAt }
    }
    return { status: 200, body: store.shares[bank.id] }
  }

  const markAll = /^\/api\/banks\/(\d+)\/questions\/mark-all-ready$/.exec(path)
  if (markAll) {
    if (!store.banks.some((b) => b.id === Number(markAll[1]))) return notFound
    const drafts = store.questions.filter((q) => q.bankId === Number(markAll[1]) && q.status === 'draft')
    // As on the server, a draft without an answer stays one.
    const answered = drafts.filter((q) => q.answer)
    store.questions = store.questions.map((q) => (answered.includes(q) ? { ...q, status: 'ready' } : q))
    return { status: 200, body: { updated: answered.length, needAnswer: drafts.length - answered.length } }
  }

  // Select mode. As on the server, an id from another bank is left alone, and 500 ids is the most.
  const picked = /^\/api\/banks\/(\d+)\/questions\/(mark-ready|delete)$/.exec(path)
  if (picked) {
    const bankId = Number(picked[1])
    if (!store.banks.some((b) => b.id === bankId)) return notFound
    const ids = [...new Set((body as { ids?: number[] }).ids ?? [])]
    if (ids.length === 0) return { status: 400, body: { status: 400, code: 'validation_failed', errors: { ids: ['no_questions_picked'] } } }
    if (ids.length > 500) return { status: 400, body: { status: 400, code: 'validation_failed', errors: { ids: ['too_many_questions_picked'] } } }
    const mine = store.questions.filter((q) => q.bankId === bankId && ids.includes(q.id))
    if (picked[2] === 'delete') {
      store.questions = store.questions.filter((q) => !mine.includes(q))
      return { status: 200, body: { deleted: mine.length } }
    }
    const drafts = mine.filter((q) => q.status === 'draft')
    const answered = drafts.filter((q) => q.answer)
    store.questions = store.questions.map((q) => (answered.includes(q) ? { ...q, status: 'ready' } : q))
    return { status: 200, body: { updated: answered.length, needAnswer: drafts.length - answered.length } }
  }

  const oneStatus = /^\/api\/questions\/(\d+)\/status$/.exec(path)
  if (oneStatus) {
    const index = store.questions.findIndex((q) => q.id === Number(oneStatus[1]))
    if (index < 0) return notFound
    const { status } = body as { status: Question['status'] }
    if (status === 'ready' && !store.questions[index].answer) return { status: 409, body: { status: 409, code: 'answer_needed' } }
    store.questions[index] = { ...store.questions[index], status }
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
    // Saving in the editor settles what an import asked to be checked.
    store.questions[index] = { ...store.questions[index], ...written(body as QuestionInput), importFlags: [], droppedOptions: [] }
    return { status: 200, body: store.questions[index] }
  }

  return null
}
