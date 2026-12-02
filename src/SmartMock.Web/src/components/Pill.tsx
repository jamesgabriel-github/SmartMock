import type { ReactNode } from 'react'
import { cx } from './cx'

export type PillTone = 'neutral' | 'good' | 'warn' | 'bad' | 'quiet' | 'accent'

const tones: Record<PillTone, string> = {
  neutral: 'border-transparent bg-sunk text-muted',
  good: 'border-transparent bg-good-soft text-good',
  warn: 'border-transparent bg-warn-soft text-warn',
  bad: 'border-transparent bg-bad-soft text-bad',
  quiet: 'border-line bg-transparent text-muted',
  accent: 'border-transparent bg-accent-soft text-accent',
}

export function Pill({ tone = 'neutral', children }: { tone?: PillTone; children: ReactNode }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full border-[1.5px] px-2 py-0.5 text-[0.72rem] font-bold',
        tones[tone],
      )}
    >
      {children}
    </span>
  )
}
