/* Pretend generation runs for the pretend API. */
import type { GeneratedQuestion, Source } from '../api/sources'

export const sentences = [
  'Photosynthesis is the process that plants use to make food.',
  'It is slow.',
  'The green pigment that absorbs light is called chlorophyll.',
  'Emilio Aguinaldo became the first President of the Philippines in 1899.',
]

export const generated = (sentenceIndex: number, more: Partial<GeneratedQuestion> = {}): GeneratedQuestion => ({
  format: 'objective',
  prompt: `Question about sentence ${sentenceIndex}?`,
  answer: 'chlorophyll',
  options: [],
  canBeMultipleChoice: false,
  source: { sentenceIndex, sentence: sentences[sentenceIndex] ?? 'A sentence.' },
  rule: 'definition',
  score: 0.9,
  ...more,
})

export const aSource = (id: number, more: Partial<Source> = {}): Source => ({
  id,
  purpose: 'generate',
  kind: 'text',
  label: 'Pasted text',
  status: 'done',
  errorCode: null,
  textTruncated: false,
  text: sentences.join(' '),
  sentences,
  result: {
    questions: [
      generated(0, { prompt: 'What is the process that plants use to make food?', answer: 'Photosynthesis' }),
      generated(2, {
        prompt: 'What is the green pigment that absorbs light called?',
        options: ['stomata', 'nucleus', 'membrane'],
        canBeMultipleChoice: true,
        rule: 'called',
        score: 0.95,
      }),
      generated(3, {
        format: 'trueFalse',
        prompt: 'Emilio Aguinaldo became the first President of the Philippines in 1899.',
        answer: 'True',
        rule: 'trueFalse',
        score: 0.7,
      }),
    ],
    skipped: [{ sentenceIndex: 1, sentence: sentences[1], reason: 'tooShort' }],
  },
  draftsSavedAt: null,
  ...more,
})

/** A run that's still going: no text and no result yet. */
export const aWaitingSource = (id: number, more: Partial<Source> = {}) =>
  aSource(id, { status: 'queued', text: undefined, sentences: undefined, result: undefined, ...more })
