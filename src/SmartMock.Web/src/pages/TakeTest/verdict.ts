import type { Check } from '../../api/attempts'

/** How one checked answer went. Only enumeration can be partly right. */
export type Verdict = 'right' | 'partly' | 'wrong'

export function verdictOf(check: Check): Verdict {
  if (check.score >= 1) return 'right'
  return check.score > 0 ? 'partly' : 'wrong'
}
