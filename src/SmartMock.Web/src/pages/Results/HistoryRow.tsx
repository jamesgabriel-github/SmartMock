/* One finished test, in its bank's hue. The whole row opens the result. */
import { Link } from 'react-router'
import type { AttemptRow } from '../../api/attempts'
import { cx } from '../../components/cx'
import { Ring } from '../../components/Ring'
import { agoText, timeText } from '../../i18n/dates'
import { useLanguage } from '../../i18n/languageContext'

export function HistoryRow({ row, index }: { row: AttemptRow; index: number }) {
  const { t, language } = useLanguage()
  const finished = new Date(row.finishedAt)
  const parts = [
    t(row.mode === 'exam' ? 'mode.exam' : 'mode.practice'),
    t(row.questionCount === 1 ? 'results.questionCountOne' : 'results.questionCount', { n: row.questionCount }),
    `${agoText(t, finished)}, ${timeText(language, finished)}`,
  ]

  return (
    // Each page of twenty staggers in afresh.
    <li className="animate-pop-in" style={{ animationDelay: `${Math.min(index % 20, 10) * 40}ms` }}>
      <Link
        to={`/results/${row.id}`}
        className={cx(
          `hue-${row.hue}`,
          'grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-card border-[1.5px] border-l-8 border-line border-l-hl bg-surface px-[18px] py-3',
          'transition-[translate,box-shadow] duration-150 ease-soft hover:translate-x-[3px] hover:shadow-raised phone:gap-3 phone:px-3',
        )}
      >
        <span className={row.passed ? 'text-good' : 'text-muted'}>
          <Ring value={row.percent} label={t('ring.score', { n: row.percent })} size={50} stroke={5} />
        </span>
        <span className="grid min-w-0">
          <b className="wrap-anywhere">{row.bankName}</b>
          <span className="text-[0.8rem] text-muted">{parts.join(' · ')}</span>
        </span>
        <span
          className={cx(
            'text-[0.75rem] font-extrabold tracking-[0.08em] uppercase',
            row.passed ? 'text-good' : 'text-warn',
          )}
        >
          {t(row.passed ? 'results.passed' : 'results.review')}
        </span>
      </Link>
    </li>
  )
}
