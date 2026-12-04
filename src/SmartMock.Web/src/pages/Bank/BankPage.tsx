/* The bank page (docs/05 section 5.4): the band with Share and Take a test, then the Questions, Generate
   drafts and Import a test tabs. */
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useBank, type BankDetail } from '../../api/banks'
import { ApiError } from '../../api/client'
import { Button } from '../../components/Button'
import { Count } from '../../components/Count'
import { Crumb } from '../../components/Crumb'
import { cx } from '../../components/cx'
import { ShareIcon } from '../../components/icons'
import { LoadError } from '../../components/LoadError'
import { useT } from '../../i18n/languageContext'
import { NotFound } from '../NotFound/NotFoundPage'
import { GenerateTab } from './Generate/GenerateTab'
import { ImportTab } from './Import/ImportTab'
import { QuestionsTab } from './QuestionsTab'
import { SharePanel } from './Share/SharePanel'

const isNotFound = (error: unknown) => error instanceof ApiError && error.status === 404

export function BankPage() {
  const { bankId = '' } = useParams()
  // Bank ids are plain numbers. Anything else can't be one, so don't ask.
  if (!/^[1-9]\d{0,14}$/.test(bankId)) return <NotFound signedIn />
  return <Bank id={Number(bankId)} />
}

function Bank({ id }: { id: number }) {
  const t = useT()
  const bank = useBank(id)

  // Another user's bank answers like one that doesn't exist.
  if (isNotFound(bank.error)) return <NotFound signedIn />
  if (!bank.data) return bank.isError ? <LoadError onRetry={() => void bank.refetch()} /> : null

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-[22px]">
      <Crumb to="/banks">{t('bank.crumb')}</Crumb>
      {/* Another bank starts with its share panel closed and its tabs afresh. */}
      <BandAndShare key={`share-${id}`} bank={bank.data} />
      <BankTabs key={`tabs-${id}`} bankId={id} />
    </div>
  )
}

type Tab = 'questions' | 'generate' | 'import'

const tabs: Tab[] = ['questions', 'generate', 'import']

/* A tab's name, and a shorter one for narrow phones. */
const tabNames = {
  questions: ['bank.questions', null],
  generate: ['bank.generate', 'bank.generateShort'],
  import: ['bank.import', 'bank.importShort'],
} as const

/** The three tabs. The last two are ?tab=generate and ?tab=import, so they can be linked to and survive a
    refresh. */
function BankTabs({ bankId }: { bankId: number }) {
  const t = useT()
  const [search, setSearch] = useSearchParams()
  const tab: Tab = tabs.find((name) => name === search.get('tab')) ?? 'questions'
  const id = useId()
  const buttons = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({})
  /** Set when drafts are saved: the button that did it is going, so its tab takes the focus. */
  const justSaved = useRef(false)

  useEffect(() => {
    if (justSaved.current && tab === 'questions') {
      justSaved.current = false
      buttons.current.questions?.focus()
    }
  }, [tab])

  function open(next: Tab) {
    setSearch(
      (current) => {
        if (next === 'questions') current.delete('tab')
        else current.set('tab', next)
        return current
      },
      { replace: true },
    )
  }

  /** After saving drafts: the Questions tab, filtered to them. */
  function showDrafts() {
    justSaved.current = true
    setSearch(
      (current) => {
        current.delete('tab')
        current.set('filter', 'draft')
        return current
      },
      { replace: true },
    )
  }

  // Arrow keys move between tabs, as in any tab list.
  function move(event: KeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const step = event.key === 'ArrowRight' ? 1 : tabs.length - 1
    const next = tabs[(tabs.indexOf(tab) + step) % tabs.length]
    open(next)
    buttons.current[next]?.focus()
  }

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-[18px]">
      <div role="tablist" aria-label={t('bank.tabs')} className="flex gap-1.5 border-b-2 border-line phone:gap-1">
        {tabs.map((name) => {
          const [full, short] = tabNames[name]
          return (
            <button
              key={name}
              ref={(button) => {
                buttons.current[name] = button
              }}
              type="button"
              role="tab"
              id={`${id}-${name}`}
              aria-selected={tab === name}
              aria-controls={tab === name ? `${id}-panel` : undefined}
              aria-label={t(full)}
              tabIndex={tab === name ? 0 : -1}
              onClick={() => open(name)}
              onKeyDown={move}
              className={cx(
                '-mb-0.5 cursor-pointer border-b-[3px] px-4 py-2.5 font-bold transition-colors duration-150 hover:text-ink phone:min-h-11 phone:flex-1 phone:px-px',
                tab === name ? 'border-accent text-ink' : 'border-transparent text-muted',
              )}
            >
              {short ? (
                <>
                  <span className="[@media(width<400px)]:hidden">{t(full)}</span>
                  <span className="hidden [@media(width<400px)]:inline">{t(short)}</span>
                </>
              ) : (
                t(full)
              )}
            </button>
          )
        })}
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${tab}`} className="min-w-0">
        {tab === 'questions' && <QuestionsTab bankId={bankId} />}
        {tab === 'generate' && <GenerateTab bankId={bankId} onSaved={showDrafts} />}
        {tab === 'import' && <ImportTab bankId={bankId} onSaved={showDrafts} />}
      </div>
    </div>
  )
}

/** The band in the bank's hue, and the share panel its Share button opens under it. */
function BandAndShare({ bank }: { bank: BankDetail }) {
  const t = useT()
  const navigate = useNavigate()
  const drafts = bank.draftCount === 1 ? t('banks.draftCountOne') : t('banks.draftCount')
  const [sharing, setSharing] = useState(false)
  const shareButton = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  function closeShare() {
    setSharing(false)
    shareButton.current?.focus()
  }

  return (
    <>
      <div
        className={cx(
          `hue-${bank.hue}`,
          'on-highlight flex flex-wrap items-end justify-between gap-4 rounded-[20px] border-2 border-on-hl px-6 py-[22px] shadow-[6px_6px_0_var(--on-hl)] phone:p-[18px]',
        )}
      >
        <div className="min-w-0">
          <p className="text-[0.72rem] font-bold tracking-[0.1em] uppercase opacity-75">{t('bank.eyebrow')}</p>
          <h1>{bank.name}</h1>
          <p className="mt-1.5 flex flex-wrap gap-x-2 opacity-80">
            <Count n={bank.readyCount} text={t('banks.readyCount')} />
            <span aria-hidden="true">·</span>
            <Count n={bank.draftCount} text={drafts} />
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            ref={shareButton}
            variant="ghost-ink"
            aria-expanded={sharing}
            aria-controls={sharing ? panelId : undefined}
            className={sharing ? 'border-accent! bg-on-hl/10' : undefined}
            onClick={() => setSharing((open) => !open)}
          >
            <ShareIcon />
            {t(bank.share ? 'share.on' : 'share.button')}
          </Button>
          <Button
            variant="ink"
            disabled={bank.readyCount === 0}
            onClick={() => void navigate(`/test/new?bankId=${bank.id}`)}
          >
            {t('common.takeTest')}
          </Button>
        </div>
      </div>
      {sharing && <SharePanel id={panelId} bankId={bank.id} onClose={closeShare} />}
    </>
  )
}
