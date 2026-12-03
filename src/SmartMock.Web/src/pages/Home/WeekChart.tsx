/* The questions answered on each of the last 7 days, as plain bars. Today is the last one. */
import { useId } from 'react'
import type { Progress } from '../../api/progress'
import { cx } from '../../components/cx'
import { Figures } from '../../components/Figures'
import { weekdayText } from '../../i18n/dates'
import { useLanguage } from '../../i18n/languageContext'

/** The count that fills a bar, until a day has more. */
const FULL_BAR = 10

/** A day with anything on it shows at least this much of a bar, in percent. */
const SHORTEST = 6

export function WeekChart({ days, total }: { days: Progress['last7Days']; total: number }) {
  const { t, language } = useLanguage()
  const title = useId()
  const full = Math.max(FULL_BAR, ...days.map((day) => day.answered))

  return (
    <section
      aria-labelledby={title}
      className="grid min-w-0 content-between gap-3 rounded-[20px] border border-line bg-surface px-5 py-[18px] shadow-raised phone:px-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h3 id={title}>{t('home.week')}</h3>
        <span className="text-[0.84rem] text-muted">
          <Figures text={t('home.weekTotal')} values={{ n: total }} />
        </span>
      </div>
      <ul className="grid h-[150px] grid-cols-7 gap-2 phone:gap-1.5">
        {days.map(({ date, answered }, i) => {
          const today = i === days.length - 1
          const label = today ? t('home.today') : weekdayText(language, date)
          return (
            // The one column keeps its width, so a long label spills evenly and doesn't push its bar aside.
            <li
              key={date}
              className="relative grid h-full min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[18px_minmax(0,1fr)_18px] justify-items-center gap-1"
            >
              {/* One sentence for screen readers, which also says when a day had none. */}
              <span className="sr-only">{t('home.dayAnswered', { day: label, n: answered })}</span>
              <span aria-hidden="true" className="num row-start-1 text-[0.72rem] font-bold text-muted">
                {answered > 0 && answered}
              </span>
              <span aria-hidden="true" className="row-start-2 flex w-full max-w-[30px] items-end overflow-hidden rounded-lg bg-sunk">
                {answered > 0 && (
                  <span
                    data-testid="bar"
                    className={cx(
                      'w-full origin-bottom animate-grow rounded-lg',
                      today ? 'bg-hl-0 shadow-[inset_0_0_0_2px_var(--on-hl)]' : 'bg-accent',
                    )}
                    style={{ height: `${Math.max(SHORTEST, (answered / full) * 100)}%` }}
                  />
                )}
              </span>
              <span
                aria-hidden="true"
                className={cx('row-start-3 text-[0.72rem] font-bold whitespace-nowrap', today ? 'text-ink' : 'text-muted')}
              >
                {label}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
