/* The bank page (docs/05 section 5.4), with its Questions and Generate drafts tabs. Share and Take a test join
   the band with their milestones. */
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { useBank, type BankDetail } from '../../api/banks'
import { ApiError } from '../../api/client'
import { useQuestions } from '../../api/questions'
import { Button } from '../../components/Button'
import { Count } from '../../components/Count'
import { Crumb } from '../../components/Crumb'
import { cx } from '../../components/cx'
import { EmptyState } from '../../components/EmptyState'
import { LoadError } from '../../components/LoadError'
import { useT } from '../../i18n/languageContext'
import { NotFound } from '../NotFound/NotFoundPage'
import { GenerateTab } from './Generate/GenerateTab'
import { QuestionCard } from './QuestionCard'
import { QuestionEditor } from './QuestionEditor'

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
      <Band bank={bank.data} />
      {/* Another bank starts its tabs afresh. */}
      <BankTabs key={id} bankId={id} />
    </div>
  )
}

type Tab = 'questions' | 'generate'

const tabs: Tab[] = ['questions', 'generate']

/** The two tabs. Generate drafts is ?tab=generate, so it can be linked to and survives a refresh. */
function BankTabs({ bankId }: { bankId: number }) {
  const t = useT()
  const [search, setSearch] = useSearchParams()
  const tab: Tab = search.get('tab') === 'generate' ? 'generate' : 'questions'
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
        if (next === 'generate') current.set('tab', next)
        else current.delete('tab')
        return current
      },
      { replace: true },
    )
  }

  // Arrow keys move between tabs, as in any tab list.
  function move(event: KeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const next = tab === 'questions' ? 'generate' : 'questions'
    open(next)
    buttons.current[next]?.focus()
  }

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-[18px]">
      <div role="tablist" aria-label={t('bank.tabs')} className="flex gap-1.5 border-b-2 border-line">
        {tabs.map((name) => (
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
            tabIndex={tab === name ? 0 : -1}
            onClick={() => open(name)}
            onKeyDown={move}
            className={cx(
              '-mb-0.5 cursor-pointer border-b-[3px] px-4 py-2.5 font-bold transition-colors duration-150 hover:text-ink phone:min-h-11',
              tab === name ? 'border-accent text-ink' : 'border-transparent text-muted',
            )}
          >
            {t(name === 'questions' ? 'bank.questions' : 'bank.generate')}
          </button>
        ))}
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${tab}`} className="min-w-0">
        {tab === 'questions' ? (
          <Questions bankId={bankId} />
        ) : (
          <GenerateTab
            bankId={bankId}
            onSaved={() => {
              justSaved.current = true
              open('questions')
            }}
          />
        )}
      </div>
    </div>
  )
}

function Band({ bank }: { bank: BankDetail }) {
  const t = useT()
  const drafts = bank.draftCount === 1 ? t('banks.draftCountOne') : t('banks.draftCount')

  return (
    <div
      className={cx(
        `hue-${bank.hue}`,
        'on-highlight rounded-[20px] border-2 border-on-hl px-6 py-[22px] shadow-[6px_6px_0_var(--on-hl)] phone:p-[18px]',
      )}
    >
      <p className="text-[0.72rem] font-bold tracking-[0.1em] uppercase opacity-75">{t('bank.eyebrow')}</p>
      <h1>{bank.name}</h1>
      <p className="mt-1.5 flex flex-wrap gap-x-2 opacity-80">
        <Count n={bank.readyCount} text={t('banks.readyCount')} />
        <span aria-hidden="true">·</span>
        <Count n={bank.draftCount} text={drafts} />
      </p>
    </div>
  )
}

/** The Questions tab: the toolbar, and the cards with the editor among them. */
function Questions({ bankId }: { bankId: number }) {
  const t = useT()
  const questions = useQuestions(bankId)
  /** The editor that's open: a new question, or the id of the one being edited. */
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  /** The editor just closed, whose button gets the focus back. */
  const [closed, setClosed] = useState<number | 'new' | null>(null)
  const writeButton = useRef<HTMLButtonElement>(null)

  // Write a question stays on the page while its editor is open. A card's Edit button is new again.
  useEffect(() => {
    if (editing === null && closed === 'new') writeButton.current?.focus()
  }, [editing, closed])

  function close() {
    setClosed(editing)
    setEditing(null)
  }

  if (!questions.data) return questions.isError ? <LoadError onRetry={() => void questions.refetch()} /> : null

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="flex justify-end">
        <Button ref={writeButton} variant="primary" size="sm" onClick={() => setEditing('new')}>
          {t('bank.write')}
        </Button>
      </div>
      {editing === 'new' && <QuestionEditor bankId={bankId} onDone={close} />}
      {questions.data.length === 0 ? (
        editing !== 'new' && <EmptyState>{t('bank.empty')}</EmptyState>
      ) : (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
          {questions.data.map((question, index) =>
            editing === question.id ? (
              <li key={question.id} className="min-w-0">
                <QuestionEditor bankId={bankId} question={question} onDone={close} />
              </li>
            ) : (
              <QuestionCard
                key={question.id}
                question={question}
                index={index}
                focusEdit={closed === question.id}
                onEdit={() => setEditing(question.id)}
              />
            ),
          )}
        </ul>
      )}
    </div>
  )
}
