/* A pretend result and history, for the pretend API. */
import type { AttemptPage, AttemptRow, ResultItem, TestResult } from '../api/attempts'

export const aRow = (id: number, more: Partial<AttemptRow> = {}): AttemptRow => ({
  id,
  bankName: 'Philippine History',
  hue: 1,
  mode: 'practice',
  questionCount: 10,
  percent: 80,
  passed: true,
  finishedAt: new Date().toISOString(),
  ...more,
})

export const aPage = (items: AttemptRow[], nextBefore: number | null = null) => ({
  status: 200,
  body: { items, nextBefore } satisfies AttemptPage,
})

export const aResultItem = (position: number, more: Partial<ResultItem> = {}): ResultItem => ({
  position,
  runAs: 'identification',
  prompt: `Question ${position}?`,
  yourAnswer: 'Manila',
  yourItems: null,
  correctAnswer: 'Manila',
  correctItems: null,
  score: 1,
  hit: null,
  total: null,
  matchedBy: 'exact',
  explanation: null,
  sourceExcerpt: null,
  ...more,
})

export const aResult = (more: Partial<TestResult> = {}): TestResult => ({
  id: 88,
  bankId: 1,
  bankExists: true,
  shareCode: null,
  bankName: 'Philippine History',
  hue: 1,
  style: 'multipleChoice',
  mode: 'practice',
  delivery: 'text',
  startedAt: new Date(Date.now() - 412_000).toISOString(),
  finishedAt: new Date().toISOString(),
  durationSeconds: 412,
  timedOut: false,
  questionCount: 1,
  score: 1,
  percent: 100,
  passMark: 75,
  verdict: 'excellent',
  fullyCorrect: 1,
  bestRun: null,
  isNewBest: false,
  byType: [{ runAs: 'identification', got: 1, of: 1 }],
  items: [aResultItem(1)],
  ...more,
})
