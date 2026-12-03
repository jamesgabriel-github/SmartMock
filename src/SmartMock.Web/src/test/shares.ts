/* What a share code opens, for the pretend API. */
import type { SharedPreview, SharedQuestion } from '../api/sharing'

export const aSharedQuestion = (position: number, more: Partial<SharedQuestion> = {}): SharedQuestion => ({
  position,
  format: 'objective',
  canBeMultipleChoice: true,
  itemCount: null,
  prompt: `Question ${position}?`,
  ...more,
})

/** A classmate's bank, as someone else sees it. The counts follow the questions. */
export function aPreview(more: Partial<SharedPreview> = {}): SharedPreview {
  const questions = more.questions ?? [
    aSharedQuestion(1, { prompt: 'Who became the first President of the Philippines in 1899?' }),
    aSharedQuestion(2, { canBeMultipleChoice: false, prompt: 'Who wrote Noli Me Tangere?' }),
    aSharedQuestion(3, { format: 'enumeration', canBeMultipleChoice: false, itemCount: 3, prompt: 'Name the branches.' }),
  ]
  const count = (format: SharedQuestion['format']) => questions.filter((q) => q.format === format).length
  return {
    code: 'K7QX4M2P',
    name: 'Philippine History',
    ownerFirstName: 'Marco',
    hue: 1,
    questionCount: questions.length,
    counts: { objective: count('objective'), enumeration: count('enumeration'), trueFalse: count('trueFalse') },
    questions,
    isOwner: false,
    myCopyBankId: null,
    ...more,
  }
}
