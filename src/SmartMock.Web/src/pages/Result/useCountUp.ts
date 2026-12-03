import { useEffect, useState } from 'react'
import { REDUCED_MOTION, useMediaQuery } from '../../components/useMediaQuery'

/** Counts from 0 up to the target, slowing as it gets there. Under reduced motion it's there at once. */
export function useCountUp(target: number, ms = 900) {
  const still = useMediaQuery(REDUCED_MOTION)
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (still) return
    let frame = 0
    let start: number | null = null
    function step(now: number) {
      start ??= now
      const done = Math.min(1, (now - start) / ms)
      setValue(Math.round(target * (1 - (1 - done) ** 3)))
      if (done < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, ms, still])

  return still ? target : value
}
