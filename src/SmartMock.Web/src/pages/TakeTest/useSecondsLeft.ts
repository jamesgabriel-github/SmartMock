import { useEffect, useState } from 'react'

const until = (endsAt: number | null) => (endsAt === null ? null : Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)))

/** Whole seconds until endsAt (a Date.now() time), down to 0. Null without a timer. It's read from the clock
    each time, so a tab that slept catches up at once. */
export function useSecondsLeft(endsAt: number | null) {
  const [left, setLeft] = useState(() => until(endsAt))

  useEffect(() => {
    if (endsAt === null) return
    const timer = setInterval(() => setLeft(until(endsAt)), 250)
    return () => clearInterval(timer)
  }, [endsAt])

  return left
}

/** 05:00, 00:09 and so on. */
export function clockText(seconds: number) {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${two(Math.floor(seconds / 60))}:${two(seconds % 60)}`
}
