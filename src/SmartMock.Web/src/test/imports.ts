/* Pretend imports for the pretend API. */
import type { ImportResult, PaperQuestion } from '../api/imports'

export const paperQuestion = (number: number, more: Partial<PaperQuestion> = {}): PaperQuestion => ({
  number,
  part: '',
  format: 'objective',
  prompt: `Question number ${number}?`,
  answer: 'Nucleus',
  acceptedAnswers: [],
  wrongOptions: ['Cell wall', 'Cytoplasm', 'Vacuole'],
  droppedOptions: [],
  items: [],
  answerFrom: 'key',
  flags: [],
  ...more,
})

/** Two parts: two multiple choice questions, then a true or false without an answer, and a skipped item. */
export const anImport = (more: Partial<ImportResult> = {}): ImportResult => ({
  questions: [
    paperQuestion(1, { part: 'Test I. Multiple Choice', prompt: 'Which part of the cell controls its activities?' }),
    paperQuestion(2, {
      part: 'Test I. Multiple Choice',
      prompt: 'Which organelle is the powerhouse of the cell?',
      answer: 'Mitochondrion',
      wrongOptions: ['Ribosome', 'Golgi body', 'Lysosome'],
      droppedOptions: ['Chloroplast'],
      answerFrom: 'marked',
      flags: ['extraWrongOptions'],
    }),
    paperQuestion(1, {
      part: 'Test II. True or False',
      format: 'trueFalse',
      prompt: 'Plant cells have a cell wall.',
      answer: '',
      wrongOptions: [],
      answerFrom: null,
      flags: ['noAnswer'],
    }),
  ],
  skipped: [{ number: 1, part: 'Test III. Matching Type', reason: 'matching', excerpt: '1. Robert Hooke\na. Cell theory' }],
  stats: { found: 3, withAnswers: 2, keyFound: true, keyEntries: 3, keyUnmatched: [7], missingNumbers: [], looseChoicesAfter: [], truncated: false },
  ...more,
})
