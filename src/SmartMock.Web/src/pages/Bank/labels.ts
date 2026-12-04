import type { AnswerFrom, ImportFlag, ImportSkipReason } from '../../api/imports'
import type { Question } from '../../api/questions'
import type { SkipReason } from '../../api/sources'
import { isMessageKey, type Translate } from '../../i18n/t'

/** The name of a basic mode rule. Two rules can share a name; one we don't know is shown as it is. */
export function ruleLabel(t: Translate, rule: string) {
  const key = `rule.${rule}`
  return isMessageKey(key) ? t(key) : rule
}

export const skipLabel = (t: Translate, reason: SkipReason) => t(`skip.${reason}`)

/** Where a saved question came from: written by hand, imported, with its source, or generated, with its rule
    and score. */
export function originLabel(
  t: Translate,
  question: Pick<Question, 'origin' | 'rule' | 'score' | 'sourceKind' | 'sourceLabel'>,
) {
  if (question.origin === 'manual') return t('question.manual')
  if (question.origin === 'imported') {
    // Typed text has a label of the app's own; a file's name and the like are the user's.
    const source = question.sourceKind === 'text' ? t('import.typed') : question.sourceLabel
    return [t('question.imported'), source].filter(Boolean).join(' · ')
  }
  const parts = [t('question.generated'), question.rule && ruleLabel(t, question.rule), question.score?.toFixed(2)]
  return parts.filter(Boolean).join(' · ')
}

export function formatLabel(t: Translate, question: Pick<Question, 'format' | 'canBeMultipleChoice'>) {
  if (question.format === 'enumeration') return t('format.enumeration')
  if (question.format === 'trueFalse') return t('format.trueFalse')
  return t(question.canBeMultipleChoice ? 'format.objectiveBoth' : 'format.objectiveId')
}

/** The answer as shown, or nothing for an imported draft that has none. True and False are the app's words,
    so they're translated; everything else is the user's own text. */
export function answerText(t: Translate, question: { format: Question['format']; answer: string; items?: string[] }) {
  if (question.format === 'enumeration') return question.items?.join('; ') ?? question.answer
  if (question.format === 'trueFalse' && question.answer) {
    return t(question.answer === 'False' ? 'answer.false' : 'answer.true')
  }
  return question.answer
}

export const importSkipLabel = (t: Translate, reason: ImportSkipReason) => t(`importSkip.${reason}`)

const answerFromKeys = { key: 'import.fromKey', inline: 'import.fromInline', marked: 'import.fromMarked' } as const

/** Where the paper gave an imported answer. */
export const answerFromLabel = (t: Translate, from: AnswerFrom) => t(answerFromKeys[from])

type Choices = { wrongOptions: string[]; droppedOptions: string[] }

/** The short name of something to check on an imported question (docs/07 section 3.5). */
export function importFlagLabel(t: Translate, flag: ImportFlag, question: Choices) {
  return t(`importFlag.${flag}`, { n: question.wrongOptions.length + question.droppedOptions.length })
}

/** The same in a full sentence, for the editor. */
export function importCheckText(t: Translate, flag: ImportFlag, question: Question) {
  const choices = [...question.wrongOptions, ...question.droppedOptions]

  if (flag === 'noAnswer' && question.format === 'objective' && question.wrongOptions.length > 0) {
    return t('importCheck.noAnswerChoices', { choices: choices.join(' · ') })
  }
  if (flag === 'extraWrongOptions') {
    // The right one is among the choices, unless the key's answer wasn't one of them.
    const answer = question.importFlags.includes('answerNotInChoices') ? 0 : 1
    return t('importCheck.extraWrongOptions', { n: choices.length + answer, others: question.droppedOptions.join(' · ') })
  }
  return t(`importCheck.${flag}`)
}
