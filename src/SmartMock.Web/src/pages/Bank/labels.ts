import type { Question } from '../../api/questions'
import type { SkipReason } from '../../api/sources'
import { isMessageKey, type Translate } from '../../i18n/t'

/** The name of a basic mode rule. Two rules can share a name; one we don't know is shown as it is. */
export function ruleLabel(t: Translate, rule: string) {
  const key = `rule.${rule}`
  return isMessageKey(key) ? t(key) : rule
}

export const skipLabel = (t: Translate, reason: SkipReason) => t(`skip.${reason}`)

/** Where a saved question came from: written by hand, or generated, with its rule and score. */
export function originLabel(t: Translate, question: Pick<Question, 'origin' | 'rule' | 'score'>) {
  if (question.origin === 'manual') return t('question.manual')
  const parts = [t('question.generated'), question.rule && ruleLabel(t, question.rule), question.score?.toFixed(2)]
  return parts.filter(Boolean).join(' · ')
}

export function formatLabel(t: Translate, question: Pick<Question, 'format' | 'canBeMultipleChoice'>) {
  if (question.format === 'enumeration') return t('format.enumeration')
  if (question.format === 'trueFalse') return t('format.trueFalse')
  return t(question.canBeMultipleChoice ? 'format.objectiveBoth' : 'format.objectiveId')
}

/** The answer as shown. True and False are the app's words, so they're translated; everything else is
    the user's own text. */
export function answerText(t: Translate, question: { format: Question['format']; answer: string; items?: string[] }) {
  if (question.format === 'enumeration') return question.items?.join('; ') ?? question.answer
  if (question.format === 'trueFalse') return t(question.answer === 'False' ? 'answer.false' : 'answer.true')
  return question.answer
}
