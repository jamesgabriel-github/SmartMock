/* Tests and results (docs/06 section 5.4). */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { bankChanged } from './banks'
import { postJson } from './client'

export type TestStyle = 'multipleChoice' | 'identification'
export type TestMode = 'practice' | 'exam'
export type TestDelivery = 'text' | 'voice'

/** How one question runs, decided when the test starts. */
export type RunAs = 'multipleChoice' | 'identification' | 'enumeration' | 'trueFalse'

export type TestSettings = {
  style: TestStyle
  mode: TestMode
  count: number
  shuffle: boolean
  /** Null for no timer. */
  timerMinutes: number | null
  delivery: TestDelivery
}

export type TestItem = {
  position: number
  runAs: RunAs
  prompt: string
  /** Multiple choice only. */
  choices: string[] | null
  /** Enumeration only: how many items to write. */
  itemCount: number | null
  language: 'en' | 'fil' | null
}

/** A test while it's running. It holds no answers. */
export type Test = {
  attemptId: number
  bankName: string
  hue: number
  style: TestStyle
  mode: TestMode
  delivery: TestDelivery
  startedAt: string
  deadlineAt: string | null
  /** By the server's clock. */
  secondsLeft: number | null
  items: TestItem[]
  inARow: number
}

export function useStartTest() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (settings: TestSettings & { bankId: number }) => postJson<Test>('/api/attempts', settings),
    // A refusal usually means the bank changed somewhere else, so its counts are read again.
    onError: (_, { bankId }) => bankChanged(client, bankId),
  })
}
