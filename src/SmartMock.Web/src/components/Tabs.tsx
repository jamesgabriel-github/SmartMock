import type { ReactNode } from 'react'
import { cx } from './cx'

type TabsProps<T extends string> = {
  /** What the tabs choose between, for screen readers. */
  label: string
  value: T
  options: ReadonlyArray<{ value: T; label: ReactNode }>
  onChange: (value: T) => void
  className?: string
  /** For a filter over one list: pressed buttons in a group instead of tabs. */
  pressed?: boolean
  /** The id of a hint under the control. */
  describedBy?: string
}

/** The segmented control: a rounded track with the chosen segment as a raised pill. */
export function Tabs<T extends string>({ label, value, options, onChange, className, pressed, describedBy }: TabsProps<T>) {
  return (
    <div
      role={pressed ? 'group' : 'tablist'}
      aria-label={label}
      aria-describedby={describedBy}
      className={cx('flex gap-0.5 rounded-full bg-sunk p-1', className)}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role={pressed ? undefined : 'tab'}
          aria-selected={pressed ? undefined : option.value === value}
          aria-pressed={pressed ? option.value === value : undefined}
          onClick={() => onChange(option.value)}
          className={cx(
            'flex-1 cursor-pointer rounded-full px-[15px] py-[7px] text-[0.88rem] font-bold transition-[background-color,color,box-shadow] duration-150 ease-soft phone:min-h-11',
            option.value === value ? 'bg-surface text-ink shadow-raised' : 'text-muted',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
