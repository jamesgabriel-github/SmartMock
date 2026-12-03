import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useDeleteBank, useRenameBank, type BankSummary } from '../../api/banks'
import { useErrorToast } from '../../api/useErrorToast'
import { Button } from '../../components/Button'
import { Count } from '../../components/Count'
import { cx } from '../../components/cx'
import { InlineConfirm } from '../../components/InlineConfirm'
import { Pill } from '../../components/Pill'
import { Ring } from '../../components/Ring'
import { useToast } from '../../components/toastContext'
import { useT } from '../../i18n/languageContext'
import { BANK_NAME_MAX } from './limits'

type Action = 'rename' | 'delete'

export function BankCard({ bank, index }: { bank: BankSummary; index: number }) {
  const t = useT()
  const navigate = useNavigate()
  const toast = useToast()
  const showError = useErrorToast()
  const remove = useDeleteBank(bank.id)
  const [action, setAction] = useState<Action | null>(null)
  /** The action just closed, whose button gets the focus back. */
  const [closed, setClosed] = useState<Action | null>(null)
  const renameButton = useRef<HTMLButtonElement>(null)

  // Rename stays on the card while the name is a field, so the focus is moved back by hand. The other
  // buttons are new again after their confirm, and take it themselves.
  useEffect(() => {
    if (action === null && closed === 'rename') renameButton.current?.focus()
  }, [action, closed])

  function close() {
    setClosed(action)
    setAction(null)
  }

  async function deleteBank() {
    if (remove.isPending) return
    try {
      await remove.mutateAsync()
      toast(t('banks.deleted'))
    } catch (error) {
      close()
      showError(error)
    }
  }

  const questions = bank.readyCount + bank.draftCount
  const drafts = bank.draftCount === 1 ? t('banks.draftCountOne') : t('banks.draftCount')

  return (
    <li
      className={cx(
        `hue-${bank.hue}`,
        'grid animate-pop-in content-start overflow-hidden rounded-[18px] border-2 border-on-hl bg-surface shadow-[5px_5px_0_var(--on-hl)]',
        'transition-[translate,box-shadow] duration-200 ease-soft hover:-translate-0.5 hover:shadow-[7px_7px_0_var(--on-hl)]',
      )}
      style={{ animationDelay: `${Math.min(index, 10) * 60}ms` }}
    >
      <div className="on-highlight flex min-h-[84px] items-center justify-between gap-3 border-b-2 border-on-hl px-4 pt-4 pb-3.5">
        {action === 'rename' ? (
          <RenameForm bank={bank} onDone={close} />
        ) : (
          <h2 className="min-w-0 text-[1.08rem] leading-tight">
            <Link to={`/banks/${bank.id}`} className="underline-offset-[3px] hover:underline hover:decoration-2">
              {bank.name}
            </Link>
          </h2>
        )}
        <Ring
          value={bank.bestPercent}
          label={bank.bestPercent === null ? t('ring.none') : t('ring.best', { n: bank.bestPercent })}
          size={52}
          stroke={5}
        />
      </div>
      <div className="grid gap-3 px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[0.88rem]">
          <Count n={bank.readyCount} text={t('banks.readyCount')} />
          <span className={bank.draftCount > 0 ? 'text-warn' : 'text-muted'}>
            <Count n={bank.draftCount} text={drafts} />
          </span>
          {bank.isShared && <Pill tone="accent">{t('banks.shared')}</Pill>}
          {bank.copiedFrom && (
            <Pill tone="quiet" wrap>
              {t('banks.copyOf', { owner: bank.copiedFrom.ownerName })}
            </Pill>
          )}
        </div>
        {action === 'delete' ? (
          <InlineConfirm
            question={
              questions === 1
                ? t('banks.deleteConfirmOne', { name: bank.name })
                : t('banks.deleteConfirm', { name: bank.name, n: questions })
            }
            confirmLabel={t('common.delete')}
            cancelLabel={t('common.cancel')}
            onConfirm={() => void deleteBank()}
            onCancel={close}
          />
        ) : (
          <div className="flex flex-wrap items-center gap-1 border-t border-dashed border-line pt-2.5">
            <Button
              variant="primary"
              size="sm"
              disabled={bank.readyCount === 0}
              onClick={() => void navigate(`/test/new?bankId=${bank.id}`)}
            >
              {t('common.takeTest')}
            </Button>
            <Button size="sm" onClick={() => void navigate(`/banks/${bank.id}`)}>
              {t('banks.open')}
            </Button>
            {/* Kept together, so neither drops to a line of its own when the words are long. */}
            <div className="ml-auto flex flex-wrap justify-end gap-1">
              <Button
                variant="ghost"
                size="sm"
                ref={renameButton}
                disabled={action === 'rename'}
                onClick={() => setAction('rename')}
              >
                {t('banks.rename')}
              </Button>
              <Button variant="danger-text" size="sm" autoFocus={closed === 'delete'} onClick={() => setAction('delete')}>
                {t('common.delete')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </li>
  )
}

/** The name as a field, in the card's colored strip. */
function RenameForm({ bank, onDone }: { bank: BankSummary; onDone: () => void }) {
  const t = useT()
  const toast = useToast()
  const showError = useErrorToast()
  const rename = useRenameBank(bank.id)
  const [name, setName] = useState(bank.name)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim() || rename.isPending) return
    try {
      await rename.mutateAsync(name.trim())
      toast(t('banks.renamed'))
      onDone()
    } catch (error) {
      showError(error, ['name'])
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onDone()
      }}
      className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
    >
      <input
        aria-label={t('banks.name')}
        value={name}
        maxLength={BANK_NAME_MAX}
        autoFocus
        onChange={(event) => setName(event.target.value)}
        className="flex-[1_1_150px] text-ink"
      />
      <Button type="submit" variant="ink" size="sm" disabled={!name.trim() || rename.isPending}>
        {t('common.save')}
      </Button>
      <Button variant="ghost-ink" size="sm" onClick={onDone}>
        {t('common.cancel')}
      </Button>
    </form>
  )
}
