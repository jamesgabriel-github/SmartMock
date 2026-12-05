/* Importing a test paper (docs/06 section 5.3a). Both calls answer at once: there's no job to ask about. */
import { useMutation } from '@tanstack/react-query'
import { postForm, postJson } from './client'
import type { QuestionFormat } from './questions'

/** How the text got into the box. */
export type ImportFrom = 'typed' | 'file' | 'photos'

/** A file's text, for the box. */
export type FileText = { text: string; truncated: boolean; fileName: string }

export type ImportFlag =
  | 'noAnswer'
  | 'answerNotInChoices'
  | 'keyConflict'
  | 'extraWrongOptions'
  | 'refersToChoices'
  | 'mentionsPicture'
  | 'fromPhoto'

export type ImportSkipReason = 'matching' | 'essay' | 'tooLong' | 'noPrompt' | 'enumerationTooFew'

export type AnswerFrom = 'key' | 'inline' | 'marked'

/** A question as the parser found it (docs/07 section 5). */
export type PaperQuestion = {
  /** The number it has in the paper. */
  number: number
  /** The part's header, or empty without one. */
  part: string
  format: QuestionFormat
  prompt: string
  /** Empty when the paper gave none. */
  answer: string
  acceptedAnswers: string[]
  wrongOptions: string[]
  droppedOptions: string[]
  items: string[]
  answerFrom: AnswerFrom | null
  flags: ImportFlag[]
}

export type PaperSkip = { number: number; part: string; reason: ImportSkipReason; excerpt: string }

export type ImportResult = {
  questions: PaperQuestion[]
  skipped: PaperSkip[]
  stats: {
    found: number
    withAnswers: number
    keyFound: boolean
    keyEntries: number
    /** The numbers of the key's entries that matched no item. */
    keyUnmatched: number[]
    /** Numbers the paper seems to skip, most likely misread. */
    missingNumbers: number[]
    /** The numbers of the questions that another set of choices starts under: a number there was most likely
        misread. */
    looseChoicesAfter: number[]
    truncated: boolean
  }
}

export type Imported = { sourceId: number; result: ImportResult }

/** Reads a .docx or PDF into text. Nothing is stored. */
export function useFileText() {
  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData()
      form.append('file', file)
      return postForm<FileText>('/api/imports/file-text', form)
    },
  })
}

/** Finds the questions in the box's text. Saving them as drafts is useSaveDrafts, as with generated ones. */
export function useImport(bankId: number) {
  return useMutation({
    mutationFn: (input: { text: string; from: ImportFrom; label?: string }) =>
      postJson<Imported>(`/api/banks/${bankId}/imports`, input),
  })
}
