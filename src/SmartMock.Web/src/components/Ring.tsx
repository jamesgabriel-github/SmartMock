import type { ReactNode } from 'react'

type RingProps = {
  /** 0 to 100, or null when there's no score yet. */
  value: number | null
  /** Read by screen readers, for example "Best score 80%" or "No tests yet". */
  label: string
  size?: number
  stroke?: number
  /** For a ring whose value is counted up frame by frame, which a transition would only drag behind. */
  still?: boolean
  /** SVG content to show in the middle in place of the percent. */
  children?: ReactNode
}

export function Ring({ value, label, size = 56, stroke = 6, still = false, children }: RingProps) {
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const percent = value === null ? 0 : Math.max(0, Math.min(100, value))
  const center = size / 2

  return (
    <svg className="block flex-none" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label}>
      <circle cx={center} cy={center} r={radius} fill="none" stroke="var(--ring-track)" strokeWidth={stroke} />
      {value !== null && (
        <circle
          data-testid="ring-value"
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - percent / 100)}
          transform={`rotate(-90 ${center} ${center})`}
          className={still ? undefined : 'transition-[stroke-dashoffset] duration-900 ease-soft'}
        />
      )}
      {children ?? (
        <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fill="currentColor" className="num text-[11px] font-bold">
          {value === null ? '–' : `${Math.round(percent)}%`}
        </text>
      )}
    </svg>
  )
}
