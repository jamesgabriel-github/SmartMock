import { cx } from '../../components/cx'
import { useT } from '../../i18n/languageContext'
import type { Verdict } from './verdict'

/** Practice shows how a checked question went; Exam only that a question is answered. */
export type SegmentState = Verdict | 'answered' | 'open'

const fills: Record<SegmentState, string> = {
  open: 'bg-sunk',
  answered: 'bg-ink',
  right: 'bg-good',
  partly: 'bg-warn',
  wrong: 'bg-bad',
}

type NavigatorProps = {
  states: SegmentState[]
  current: number
  onJump: (index: number) => void
}

/** Up to this many, a phone gets rows tall enough to tap. More would push the question off the screen, and
    their segments are too narrow to aim at anyway. */
const TALL_UP_TO = 20

/** One small segment per question. Many questions wrap onto more lines instead of running off a phone, all
    the same width. */
export function Navigator({ states, current, onJump }: NavigatorProps) {
  const t = useT()

  return (
    <nav aria-label={t('test.questions')} className="grid grid-cols-[repeat(auto-fit,minmax(10px,1fr))] gap-x-1.5">
      {states.map((state, i) => (
        <button
          key={i}
          type="button"
          aria-label={t('test.question', { n: i + 1 })}
          aria-current={i === current ? 'step' : undefined}
          data-state={state}
          onClick={() => onJump(i)}
          className={cx('group flex h-6 cursor-pointer items-center rounded-full', states.length <= TALL_UP_TO && 'phone:h-11')}
        >
          <span
            className={cx(
              'h-2.5 w-full rounded-full transition-[scale,background-color] duration-300 ease-soft group-hover:scale-y-140',
              fills[state],
              i === current && 'shadow-[0_0_0_2px_var(--bg),0_0_0_4px_var(--accent)]',
            )}
          />
        </button>
      ))}
    </nav>
  )
}
