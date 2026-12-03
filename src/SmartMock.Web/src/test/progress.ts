/* Pretend progress, for the pretend API. */
import type { Progress } from '../api/progress'
import { manilaDate } from '../i18n/dates'

/** Seven days ending today, oldest first, with these counts. */
export function aWeek(today: string, counts = [0, 0, 0, 0, 0, 0, 0]) {
  return counts.map((answered, i) => ({
    date: new Date(Date.parse(today) - (6 - i) * 86_400_000).toISOString().slice(0, 10),
    answered,
  }))
}

/** With no tests taken, unless told otherwise. */
export function aProgress(more: Partial<Progress> = {}): Progress {
  const today = more.today ?? manilaDate(new Date())
  return {
    today,
    streak: { days: 0, studiedToday: false },
    last7Days: aWeek(today),
    answeredLast7Days: 0,
    recentAverage: { percent: null, tests: 0 },
    lastAttempt: null,
    ...more,
  }
}
