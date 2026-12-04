/* Generating drafts (docs/06 section 5.3). One run is kept under ["source", id] and asked about every second
   until its job is done. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { bankChanged } from './banks'
import { ApiError, getJson, postForm, postJson } from './client'
import type { QuestionFormat } from './questions'

export type SourceKind = 'text' | 'url' | 'file'

export type SourceState = 'queued' | 'extracting' | 'generating' | 'done' | 'failed'

export type SkipReason =
  | 'tooShort'
  | 'tooLong'
  | 'isQuestion'
  | 'pointsBack'
  | 'lowScore'
  | 'noFact'
  | 'duplicateAnswer'
  | 'overLimit'

/** A question as generation.schema.json has it. */
export type GeneratedQuestion = {
  format: QuestionFormat
  prompt: string
  answer: string
  /** Wrong options: exactly 3, or none. */
  options: string[]
  canBeMultipleChoice: boolean
  items?: string[]
  source: { sentenceIndex: number; sentence: string; rewritten?: string | null }
  rule: string
  score: number
}

export type SkippedSentence = { sentenceIndex: number; sentence: string; reason: SkipReason }

export type Source = {
  id: number
  /** An import's result is another shape (api/imports.ts), and comes back from the call that made it. */
  purpose: 'generate' | 'import'
  kind: SourceKind
  /** "Pasted text", the page's host name or the file name. */
  label: string
  status: SourceState
  errorCode: string | null
  textTruncated: boolean
  /* The three below come once the job is done. */
  text?: string
  sentences?: string[]
  result?: { questions: GeneratedQuestion[]; skipped: SkippedSentence[] }
  draftsSavedAt: string | null
}

export type NewSource = { kind: 'text'; text: string } | { kind: 'url'; url: string } | { kind: 'file'; file: File }

export const POLL_MS = 1000

export const isFinished = (source: Source) => source.status === 'done' || source.status === 'failed'

export function useStartSource(bankId: number) {
  return useMutation({
    mutationFn: (source: NewSource) => {
      const path = `/api/banks/${bankId}/sources`
      if (source.kind !== 'file') return postJson<{ sourceId: number }>(path, source)

      const form = new FormData()
      form.append('file', source.file)
      return postForm<{ sourceId: number }>(path, form)
    },
  })
}

export function useSource(id: number | null) {
  return useQuery({
    queryKey: ['source', id],
    queryFn: ({ signal }) => getJson<Source>(`/api/sources/${id}`, signal),
    enabled: id !== null,
    refetchInterval: ({ state }) => {
      if (state.data) return isFinished(state.data) ? false : POLL_MS
      // Not found stays not found. Anything else may pass.
      return state.error instanceof ApiError && state.error.status === 404 ? false : POLL_MS
    },
    refetchOnWindowFocus: false,
  })
}

export function useSaveDrafts(bankId: number, sourceId: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (indexes: number[]) => postJson<{ created: number }>(`/api/sources/${sourceId}/drafts`, { indexes }),
    onSettled: () => bankChanged(client, bankId),
  })
}
