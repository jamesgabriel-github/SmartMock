/* Home's four numbers: the day streak, the questions of the last 7 days, the recent average and the drafts. */
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import type { BankSummary } from '../../api/banks'
import type { Progress } from '../../api/progress'
import { cx } from '../../components/cx'
import { FlameIcon } from '../../components/icons'
import { useT } from '../../i18n/languageContext'

/** How many tests the average covers, which its label says when there are none yet. */
const AVERAGED = 5

const tile = 'h-full w-full rounded-card border border-line px-[18px] py-4 text-left shadow-raised phone:px-3.5 phone:py-[13px]'

function Figure({ value, label, tone }: { value: ReactNode; label: string; tone?: string }) {
  return (
    <span className="grid min-w-0 content-start gap-1">
      <span className={cx('num text-[1.9rem] leading-[1.1] font-bold phone:text-[1.5rem]', tone)}>{value}</span>{' '}
      <span className="text-[0.82rem] font-semibold text-muted wrap-anywhere">{label}</span>
    </span>
  )
}

export function Tiles({ progress, banks }: { progress: Progress; banks: BankSummary[] }) {
  const t = useT()
  const navigate = useNavigate()
  const { streak, answeredLast7Days: answered, recentAverage } = progress
  const drafts = banks.reduce((sum, bank) => sum + bank.draftCount, 0)
  // Banks come newest first.
  const withDrafts = banks.find((bank) => bank.draftCount > 0)

  return (
    <ul className="grid grid-cols-4 gap-3 [@media(width<=820px)]:grid-cols-2">
      <li>
        <div
          data-lit={streak.studiedToday || undefined}
          className={cx(
            tile,
            'flex items-center gap-3 phone:gap-2',
            streak.studiedToday ? 'bg-[color-mix(in_srgb,var(--flame)_10%,var(--surface))]' : 'bg-surface',
          )}
        >
          {/* Faded until there's a test today. */}
          <FlameIcon lit className={cx('size-9 phone:size-7', !streak.studiedToday && 'opacity-45')} />
          <Figure value={streak.days} label={t('home.streak')} />
        </div>
      </li>
      <li>
        <div className={cx(tile, 'bg-surface')}>
          <Figure value={answered} label={t(answered === 1 ? 'home.weekTileOne' : 'home.weekTile')} />
        </div>
      </li>
      <li>
        <div className={cx(tile, 'bg-surface')}>
          <Figure
            value={recentAverage.percent === null ? '–' : `${recentAverage.percent}%`}
            label={
              recentAverage.tests === 1 ? t('home.averageOne') : t('home.average', { n: recentAverage.tests || AVERAGED })
            }
          />
        </div>
      </li>
      <li>
        <button
          type="button"
          disabled={!withDrafts}
          onClick={() => withDrafts && void navigate(`/banks/${withDrafts.id}?filter=draft`)}
          className={cx(
            tile,
            'flex items-start bg-surface transition-[translate,box-shadow] duration-150 ease-soft enabled:cursor-pointer enabled:hover:-translate-y-0.5 enabled:hover:shadow-float',
          )}
        >
          <Figure
            value={drafts}
            label={t(drafts === 0 ? 'home.draftsNone' : drafts === 1 ? 'home.draftsOne' : 'home.drafts')}
            tone={drafts > 0 ? 'text-warn' : undefined}
          />
        </button>
      </li>
    </ul>
  )
}
