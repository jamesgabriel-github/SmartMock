/* Questions (docs/06 section 5.2), kept under ["questions", bankId, filter]. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { bankChanged, questionsKey } from './banks'
import { deleteJson, getJson, patchJson, postJson, putJson } from './client'
import type { ImportFlag } from './imports'

export type QuestionFormat = 'objective' | 'enumeration' | 'trueFalse'

/** Only Ready questions can appear in tests. */
export type QuestionStatus = 'draft' | 'ready'

export type QuestionInput = {
  format: QuestionFormat
  prompt: string
  answer: string
  items: string[]
  wrongOptions: string[]
  acceptedAnswers: string[]
  explanation: string
}

export type Question = Omit<QuestionInput, 'explanation'> & {
  id: number
  bankId: number
  explanation: string | null
  checkExplanation: boolean
  status: QuestionStatus
  origin: 'manual' | 'basic' | 'imported'
  rule: string | null
  score: number | null
  language: 'en' | 'fil' | null
  sourceExcerpt: string | null
  /** What to check on an imported question, until it's saved in the editor. */
  importFlags: ImportFlag[]
  /** An imported question's choices beyond the 3 wrong options. */
  droppedOptions: string[]
  /* The kind and label of the source it came from. Both null for a hand-written or copied question. */
  sourceKind: 'text' | 'url' | 'file' | 'photos' | null
  sourceLabel: string | null
  createdAt: string
  updatedAt: string
  canBeMultipleChoice: boolean
}

export function useQuestions(bankId: number) {
  return useQuery({
    queryKey: [...questionsKey(bankId), 'all'],
    queryFn: ({ signal }) => getJson<Question[]>(`/api/banks/${bankId}/questions`, signal),
  })
}

/** Saves a new question, or the one with this id. */
export function useSaveQuestion(bankId: number, id?: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: QuestionInput) =>
      id === undefined
        ? postJson<Question>(`/api/banks/${bankId}/questions`, input)
        : putJson<Question>(`/api/questions/${id}`, input),
    onSettled: () => bankChanged(client, bankId),
  })
}

export function useSetQuestionStatus(bankId: number, id: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (status: QuestionStatus) => patchJson<Question>(`/api/questions/${id}/status`, { status }),
    onSettled: () => bankChanged(client, bankId),
  })
}

/** Marks every draft in the bank Ready, and answers how many there were. Drafts without an answer stay
    drafts, and are counted in needAnswer. */
export function useMarkAllReady(bankId: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => postJson<{ updated: number; needAnswer: number }>(`/api/banks/${bankId}/questions/mark-all-ready`),
    onSettled: () => bankChanged(client, bankId),
  })
}

/** The server takes at most this many picked ids in one call. */
export const MOST_PICKED = 500

/** Sends a big pick in batches, one after another, and adds up what each answers. */
async function inBatches<T extends Record<string, number>>(ids: number[], send: (batch: number[]) => Promise<T>) {
  const total: Record<string, number> = {}
  for (let from = 0; from < ids.length; from += MOST_PICKED) {
    const counts = await send(ids.slice(from, from + MOST_PICKED))
    for (const [name, count] of Object.entries(counts)) total[name] = (total[name] ?? 0) + count
  }
  return total as T
}

/** Select mode: marks the drafts among these ids Ready. Drafts with no answer stay drafts and are counted in
    needAnswer. */
export function useMarkQuestionsReady(bankId: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (ids: number[]) =>
      inBatches(ids, (batch) =>
        postJson<{ updated: number; needAnswer: number }>(`/api/banks/${bankId}/questions/mark-ready`, { ids: batch }),
      ),
    onSettled: () => bankChanged(client, bankId),
  })
}

/** Select mode: deletes these questions of the bank, and answers how many went. */
export function useDeleteQuestions(bankId: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (ids: number[]) =>
      inBatches(ids, (batch) => postJson<{ deleted: number }>(`/api/banks/${bankId}/questions/delete`, { ids: batch })),
    onSettled: () => bankChanged(client, bankId),
  })
}

export function useDeleteQuestion(bankId: number, id: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => deleteJson(`/api/questions/${id}`),
    onSettled: () => bankChanged(client, bankId),
  })
}
