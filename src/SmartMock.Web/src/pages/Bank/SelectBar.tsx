/* The bar select mode puts under the Questions toolbar (docs/05 section 5.4): Select all, how many are picked,
   and what can be done with them. It sticks under the header while the list scrolls. */
import { useEffect, useRef } from 'react'
import { Button } from '../../components/Button'
import { cx } from '../../components/cx'
import { CheckIcon, TrashIcon } from '../../components/icons'
import { InlineConfirm } from '../../components/InlineConfirm'
import { useT } from '../../i18n/languageContext'

type SelectBarProps = {
  /** How many cards the filter shows, and how many of them are picked. */
  shown: number
  picked: number
  /** The picked drafts that have an answer, which Mark ready will change, and the picked drafts in all. */
  canReady: number
  pickedDrafts: number
  /** Asking "Delete {n} questions?". */
  confirming: boolean
  /** The confirm was just cancelled, so Delete gets the focus back. */
  cancelledConfirm: boolean
  /** A call is on its way. */
  busy: boolean
  onToggleAll: () => void
  onMarkReady: () => void
  onAskDelete: () => void
  onConfirmDelete: () => void
  onCancelDelete: () => void
  onDone: () => void
}

export function SelectBar({
  shown,
  picked,
  canReady,
  pickedDrafts,
  confirming,
  cancelledConfirm,
  busy,
  onToggleAll,
  onMarkReady,
  onAskDelete,
  onConfirmDelete,
  onCancelDelete,
  onDone,
}: SelectBarProps) {
  const t = useT()
  const allBox = useRef<HTMLInputElement>(null)
  const all = shown > 0 && picked === shown
  const some = picked > 0 && !all

  // A tick box is half-ticked only from script.
  useEffect(() => {
    if (allBox.current) allBox.current.indeterminate = some
  }, [some])

  return (
    <div
      role="toolbar"
      aria-label={t('bank.selectBar')}
      className={cx(
        // Under the header, which is 20 above it. Toasts are 50.
        'sticky top-[calc(env(safe-area-inset-top,0px)+66px)] z-10 flex animate-pop flex-wrap items-center gap-x-3.5 gap-y-2 rounded-card border-2 bg-surface py-2 pr-2.5 pl-3.5 transition-[border-color,box-shadow] duration-200 phone:top-[calc(env(safe-area-inset-top,0px)+58px)] phone:px-2.5',
        picked > 0 ? 'border-accent shadow-[0_0_0_4px_var(--accent-soft),var(--shadow-sm)]' : 'border-line shadow-raised',
      )}
    >
      <label className="inline-flex cursor-pointer items-center gap-2 border-r-[1.5px] border-line py-1.5 pr-3 text-[0.9rem] font-bold phone:min-h-11">
        <input
          ref={allBox}
          type="checkbox"
          autoFocus
          checked={all}
          disabled={shown === 0}
          onChange={onToggleAll}
          className="size-5 cursor-pointer"
        />
        {t('bank.selectAll')}
      </label>
      <span aria-live="polite" className="text-[0.9rem] whitespace-nowrap text-muted">
        <b key={picked} className={cx('num inline-block min-w-[1.2ch] animate-pop text-[1.05rem]', picked > 0 ? 'text-accent' : 'text-ink')}>
          {picked}
        </b>{' '}
        {t('bank.selected')}
        {picked > 0 && canReady === 0 && (
          <span className="text-[0.82rem]"> · {t(pickedDrafts > 0 ? 'bank.addAnswersFirst' : 'bank.alreadyReady')}</span>
        )}
      </span>
      <span className="flex-1" />
      {confirming ? (
        <div className="min-w-0 flex-[1_1_280px] phone:basis-full [&>div]:justify-between">
          <InlineConfirm
            question={t(picked === 1 ? 'question.deleteConfirm' : 'bank.deleteManyConfirm', { n: picked })}
            confirmLabel={picked === 1 ? t('common.delete') : t('bank.deleteN', { n: picked })}
            cancelLabel={t('common.cancel')}
            onConfirm={onConfirmDelete}
            onCancel={onCancelDelete}
          />
        </div>
      ) : (
        // Tight padding on phones, so the three still fit one row at 360px.
        <div className="flex flex-wrap items-center gap-1.5 phone:w-full phone:gap-1 phone:[&>button]:flex-1 phone:[&>button]:px-2.5">
          <Button variant="primary" size="sm" disabled={canReady === 0 || busy} onClick={onMarkReady}>
            <CheckIcon className="size-4 max-[400px]:hidden" />
            {t('question.markReady')}{' '}
            {canReady > 0 && (
              <span className="num inline-grid h-5 min-w-5 place-items-center rounded-full bg-on-accent/25 px-1.5 text-[0.75rem]">
                {canReady}
              </span>
            )}
          </Button>
          <Button
            variant="danger-text"
            size="sm"
            autoFocus={cancelledConfirm}
            disabled={picked === 0 || busy}
            onClick={onAskDelete}
          >
            <TrashIcon className="size-4 max-[400px]:hidden" />
            {t('common.delete')}
          </Button>
          <Button variant="ghost" size="sm" onClick={onDone}>
            {t('bank.selectDone')}
          </Button>
        </div>
      )}
    </div>
  )
}
