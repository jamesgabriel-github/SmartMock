import type { Question } from '../../api/questions'
import type { Translate } from '../../i18n/t'

export function formatLabel(t: Translate, question: Question) {
  if (question.format === 'enumeration') return t('format.enumeration')
  if (question.format === 'trueFalse') return t('format.trueFalse')
  return t(question.canBeMultipleChoice ? 'format.objectiveBoth' : 'format.objectiveId')
}

/** The answer as shown. True and False are the app's words, so they're translated; everything else is
    the user's own text. */
export function answerText(t: Translate, question: Question) {
  if (question.format === 'enumeration') return question.items.join('; ')
  if (question.format === 'trueFalse') return t(question.answer === 'False' ? 'answer.false' : 'answer.true')
  return question.answer
}
