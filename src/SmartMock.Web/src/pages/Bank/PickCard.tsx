/* What Generate drafts and Import a test share in their results: a question with a tick box, and the list of
   what was skipped. */
import { useId, type ReactNode } from 'react'
import { cx } from '../../components/cx'

type PickCardProps = {
  /** Where it is in its list, for the cards to arrive one after another. */
  index: number
  picked: boolean
  onToggle: () => void
  /** Beside the tick box. */
  pills: ReactNode
  prompt: string
  /** Under the question. */
  children: ReactNode
}

/** One question that was found. The whole card ticks and unticks it. */
export function PickCard({ index, picked, onToggle, pills, prompt, children }: PickCardProps) {
  const promptId = useId()

  return (
    <li className="min-w-0 animate-pop-in" style={{ animationDelay: `${Math.min(index, 10) * 60}ms` }}>
      <label
        className={cx(
          'grid min-w-0 cursor-pointer gap-2 rounded-card border-[1.5px] bg-surface px-[17px] py-[15px] transition-[border-color,opacity] duration-200',
          picked ? 'border-accent' : 'border-line opacity-50',
        )}
      >
        <span className="flex flex-wrap items-center gap-1.5">
          <input type="checkbox" checked={picked} onChange={onToggle} aria-labelledby={promptId} className="mr-1" />
          {pills}
        </span>
        <span id={promptId} className="block font-bold wrap-anywhere">
          {prompt}
        </span>
        {children}
      </label>
    </li>
  )
}

type SkippedListProps = {
  title: string
  items: ReadonlyArray<{ key: number; reason: string; text: string }>
}

export function SkippedList({ title, items }: SkippedListProps) {
  return (
    <section className="grid min-w-0 gap-2 rounded-card border-[1.5px] border-dashed border-line px-[18px] py-4">
      <h3>
        {title} <span className="num text-muted">{items.length}</span>
      </h3>
      <ul className="grid gap-2">
        {items.map((item) => (
          <li key={item.key} className="grid grid-cols-[220px_minmax(0,1fr)] gap-x-3 text-[0.88rem] phone:grid-cols-1">
            <span className="font-bold text-warn">{item.reason}</span>
            <span className="wrap-anywhere">{item.text}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
