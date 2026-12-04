/* What's in the question editor, and the same checks the server makes (docs/06 section 5.2). */
import type { Question, QuestionFormat, QuestionInput } from '../../api/questions'

export const PROMPT_MAX = 1000
export const MAX_WRONG_OPTIONS = 3
const MIN_ITEMS = 2
const STARTING_ITEMS = 3

/** The fields as typed. Each format keeps its own, so switching back and forth loses nothing. */
export type QuestionDraft = {
  format: QuestionFormat
  prompt: string
  /** Objective. */
  answer: string
  /** Comma separated. */
  alternates: string
  wrongOptions: string[]
  items: string[]
  truth: '' | 'True' | 'False'
  explanation: string
}

export function draftFrom(question?: Question): QuestionDraft {
  const objective = question?.format === 'objective' ? question : undefined
  return {
    format: question?.format ?? 'objective',
    prompt: question?.prompt ?? '',
    answer: objective?.answer ?? '',
    alternates: objective?.acceptedAnswers.join(', ') ?? '',
    wrongOptions: Array.from({ length: MAX_WRONG_OPTIONS }, (_, i) => objective?.wrongOptions[i] ?? ''),
    items: question?.items.length ? question.items : Array<string>(STARTING_ITEMS).fill(''),
    // An imported draft may have no answer yet, so nothing is picked.
    truth: question?.format === 'trueFalse' && (question.answer === 'True' || question.answer === 'False') ? question.answer : '',
    explanation: question?.explanation ?? '',
  }
}

const filled = (texts: string[]) => texts.map((text) => text.trim()).filter(Boolean)

// Every comma separates two answers, except one inside a number such as "20,000,000".
export const ANSWER_SEPARATOR = /(?<!\d),|,(?!\d{3}(?!\d))/

/** What gets sent: trimmed, without blanks, and only what the format uses. */
export function toInput(draft: QuestionDraft): QuestionInput {
  const objective = draft.format === 'objective'
  return {
    format: draft.format,
    prompt: draft.prompt.trim(),
    answer: objective ? draft.answer.trim() : draft.format === 'trueFalse' ? draft.truth : '',
    items: draft.format === 'enumeration' ? filled(draft.items) : [],
    wrongOptions: objective ? filled(draft.wrongOptions) : [],
    acceptedAnswers: objective ? filled(draft.alternates.split(ANSWER_SEPARATOR)) : [],
    explanation: draft.explanation.trim(),
  }
}

/** Capitals, accents and extra spaces don't count, but symbols do, so "-5" isn't "5" (Gab, 2026-12-02). */
export function sameAnswer(first: string, second: string) {
  const fold = (text: string) =>
    text.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()
  return fold(first) === fold(second)
}

/** The code of the first thing wrong, in the order of the fields, or null. */
export function problem(input: QuestionInput): string | null {
  if (!input.prompt) return 'prompt_required'
  if (input.prompt.length > PROMPT_MAX) return 'prompt_too_long'
  if (input.format === 'enumeration') return input.items.length < MIN_ITEMS ? 'items_too_few' : null
  if (input.format === 'trueFalse') return input.answer ? null : 'true_false_required'
  if (!input.answer) return 'answer_required'
  return input.wrongOptions.some((option) => sameAnswer(option, input.answer)) ? 'wrong_option_matches_answer' : null
}

/** Whether to warn that the explanation may no longer fit, as the server's check_explanation rule will see it. */
export function explanationNeedsChecking(question: Question | undefined, input: QuestionInput) {
  // A new question has nothing to compare, and writing the explanation again settles it.
  if (!question || !input.explanation || input.explanation !== (question.explanation ?? '')) return false

  const answer = input.format === 'enumeration' ? input.items.join('; ') : input.answer
  const answerChanged =
    answer !== question.answer ||
    input.items.length !== question.items.length ||
    input.items.some((item, i) => item !== question.items[i])
  return question.checkExplanation || answerChanged
}
