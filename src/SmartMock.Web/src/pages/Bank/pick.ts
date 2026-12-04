/* What the pick cards of a result need beside them. */
import { useState } from 'react'

export const pickLabel = 'mr-1.5 text-[0.68rem] font-bold tracking-[0.08em] text-muted uppercase'

/** Which of a result's questions are ticked. Everything starts ticked. */
export function usePicked(count: number) {
  const [left, setLeft] = useState<Set<number>>(new Set())
  const picked = Array.from({ length: count }, (_, index) => index).filter((index) => !left.has(index))

  function toggle(index: number) {
    setLeft((current) => {
      const next = new Set(current)
      if (!next.delete(index)) next.add(index)
      return next
    })
  }

  return { picked, isPicked: (index: number) => !left.has(index), toggle }
}
