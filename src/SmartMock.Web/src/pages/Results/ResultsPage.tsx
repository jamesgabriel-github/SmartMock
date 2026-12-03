/* The history of finished tests (docs/05 section 5.12). */
import { useEffect, useRef } from 'react'
import { useHistory } from '../../api/attempts'
import { useErrorToast } from '../../api/useErrorToast'
import { Button } from '../../components/Button'
import { EmptyState } from '../../components/EmptyState'
import { PlayIcon } from '../../components/icons'
import { LoadError } from '../../components/LoadError'
import { useT } from '../../i18n/languageContext'
import { useStartATest } from '../TestSetup/useStartATest'
import { HistoryRow } from './HistoryRow'

export function ResultsPage() {
  const t = useT()
  const startTest = useStartATest()

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-[22px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1>{t('results.title')}</h1>
          <p className="mt-1.5 text-muted">{t('results.sub')}</p>
        </div>
        <Button variant="primary" size="big" onClick={() => void startTest()} className="phone:w-full">
          <PlayIcon />
          {t('common.startTest')}
        </Button>
      </div>
      <History />
    </div>
  )
}

function History() {
  const t = useT()
  const showError = useErrorToast()
  const history = useHistory()
  const rows = history.data?.pages.flatMap((page) => page.items) ?? []
  const list = useRef<HTMLUListElement>(null)
  /** How many rows there were when Show more was pressed, until the next ones are in. */
  const askedAt = useRef<number | null>(null)

  // With nothing left to show, the button goes, so the first new row takes the focus.
  useEffect(() => {
    const from = askedAt.current
    if (from === null || rows.length <= from) return
    askedAt.current = null
    if (!history.hasNextPage) list.current?.querySelectorAll('a')[from]?.focus()
  }, [rows.length, history.hasNextPage])

  // Not disabled while it loads: a disabled button would drop the focus.
  async function showMore() {
    if (history.isFetchingNextPage) return
    askedAt.current = rows.length
    const answer = await history.fetchNextPage()
    if (answer.isFetchNextPageError) {
      askedAt.current = null
      showError(answer.error)
    }
  }

  if (!history.data) return history.isError ? <LoadError onRetry={() => void history.refetch()} /> : null
  if (rows.length === 0) return <EmptyState>{t('results.empty')}</EmptyState>

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <ul ref={list} className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
        {rows.map((row, index) => (
          <HistoryRow key={row.id} row={row} index={index} />
        ))}
      </ul>
      {history.hasNextPage && (
        <Button
          onClick={() => void showMore()}
          aria-busy={history.isFetchingNextPage}
          className="justify-self-center phone:w-full"
        >
          {t('results.showMore')}
        </Button>
      )}
    </div>
  )
}
