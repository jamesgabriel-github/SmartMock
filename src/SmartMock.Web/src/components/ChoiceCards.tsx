import { useId, type ReactNode } from 'react'
import { cx } from './cx'

type ChoiceCardsProps<T extends string> = {
  label: ReactNode
  hint?: ReactNode
  value: T
  options: ReadonlyArray<{ value: T; title: string; help: string }>
  onChange: (value: T) => void
}

/** Side-by-side cards with a bold title and one line of help, one of them chosen. One column on phones. */
export function ChoiceCards<T extends string>({ label, hint, value, options, onChange }: ChoiceCardsProps<T>) {
  const labelId = useId()
  const hintId = useId()

  return (
    <div role="group" aria-labelledby={labelId} aria-describedby={hint ? hintId : undefined} className="grid min-w-0 gap-1.5">
      <span id={labelId} className="text-[0.88rem] font-bold">
        {label}
      </span>
      <div className="grid grid-cols-2 gap-2.5 phone:grid-cols-1">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            className={cx(
              'grid min-w-0 cursor-pointer content-start gap-0.5 rounded-card border-2 px-[15px] py-[13px] text-left transition-[translate,box-shadow,background-color,border-color] duration-200 ease-soft',
              option.value === value
                ? '-translate-y-px border-accent bg-accent-soft shadow-[0_3px_0_var(--accent)]'
                : 'border-line bg-surface hover:border-muted',
            )}
          >
            <b className="font-display text-[0.92rem]">{option.title}</b>
            <span className="text-[0.84rem] text-muted">{option.help}</span>
          </button>
        ))}
      </div>
      {hint && (
        <div id={hintId} className="text-[0.8rem] text-muted">
          {hint}
        </div>
      )}
    </div>
  )
}
