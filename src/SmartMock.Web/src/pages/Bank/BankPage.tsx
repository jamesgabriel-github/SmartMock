/* The bank page (docs/05 section 5.4). Share and Take a test join the band, and Generate drafts becomes a
   second tab, with their milestones. */
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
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
      <Questions bankId={id} />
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
