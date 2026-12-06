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

/** Deletes these questions of the bank in one call, and answers how many went. */
export function useDeleteQuestions(bankId: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (ids: number[]) =>
      postJson<{ deleted: number }>(`/api/banks/${bankId}/questions/delete`, { ids }),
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
