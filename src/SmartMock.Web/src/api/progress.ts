/* Your progress, for Home (docs/06 section 4.3). */
import { useQuery } from '@tanstack/react-query'
import { getJson } from './client'

/** Worked out from your finished tests each time it's asked for. Days are calendar days in Philippine time,
    as yyyy-MM-dd. */
export type Progress = {
  today: string
  streak: { days: number; studiedToday: boolean }
  /** Seven days, oldest first and ending today. */
  last7Days: { date: string; answered: number }[]
  answeredLast7Days: number
  /** Of the latest tests, at most five. The percent is null with none. */
  recentAverage: { percent: number | null; tests: number }
  lastAttempt: LastAttempt | null
}

export type LastAttempt = {
  attemptId: number
  /** Null if the bank is gone or isn't yours. */
  bankId: number | null
  bankName: string
  hue: number
  finishedAt: string
  percent: number
}

export const progressKey = ['progress'] as const

export function useProgress() {
  return useQuery({ queryKey: progressKey, queryFn: ({ signal }) => getJson<Progress>('/api/me/progress', signal) })
}
