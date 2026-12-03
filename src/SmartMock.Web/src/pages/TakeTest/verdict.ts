/** How one graded answer went. Only enumeration can be partly right. */
export type Verdict = 'right' | 'partly' | 'wrong'

export function verdictOf({ score }: { score: number }): Verdict {
  if (score >= 1) return 'right'
  return score > 0 ? 'partly' : 'wrong'
}
