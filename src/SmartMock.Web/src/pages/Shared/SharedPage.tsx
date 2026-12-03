/* /s/:code: what a share code opens, with Take a test and Save a copy (docs/05 section 5.8). Guests can't
   save a copy until they log in. */
import { useId, useRef } from 'react'
import { useNavigate } from 'react-router'
import { useMe } from '../../api/session'
import { refusalOf, useCopyShared, type SharedPreview, type SharedQuestion } from '../../api/sharing'
import { useErrorToast } from '../../api/useErrorToast'
import { Button } from '../../components/Button'
import { Crumb } from '../../components/Crumb'
import { cx } from '../../components/cx'
import { Filled } from '../../components/Filled'
import { Pill } from '../../components/Pill'
import { formatCode } from '../../components/shareCode'
import { useToast } from '../../components/toastContext'
import { useT } from '../../i18n/languageContext'
import { loginPath } from '../../routing/paths'
import { formatLabel } from '../Bank/labels'
import { SharedCode } from './SharedCode'

export function SharedPage() {
  return <SharedCode>{(preview) => <Preview preview={preview} />}</SharedCode>
}

function Preview({ preview }: { preview: SharedPreview }) {
  const t = useT()
  const guest = !useMe().data

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-[22px]">
      {!guest && <Crumb to="/banks">{t('bank.crumb')}</Crumb>}
      <Band preview={preview} guest={guest} />
      {preview.questions.length > 0 && (
        <ol className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
          {preview.questions.map((question, index) => (
            <QuestionRow key={question.position} question={question} index={index} />
          ))}
        </ol>
      )}
    </div>
  )
}

const formats = ['objective', 'enumeration', 'trueFalse'] as const

/** The band in the bank's hue: whose it is, what's in it, and what to do with it. */
function Band({ preview, guest }: { preview: SharedPreview; guest: boolean }) {
  const t = useT()
  const toast = useToast()
  const showError = useErrorToast()
  const navigate = useNavigate()
  const copy = useCopyShared(preview.code)
  const emptyId = useId()
  /** Up to date at once, unlike copy.isPending, so a double tap can't save two copies. */
  const saving = useRef(false)
  const { code, name, ownerFirstName, questionCount: n, isOwner, myCopyBankId } = preview
  const empty = n === 0
  const line = [
    t('shared.by', { name: ownerFirstName }),
    t(n === 1 ? 'shared.questionsOne' : 'shared.questions', { n }),
    ...formats
      .filter((format) => preview.counts[format] > 0)
      .map((format) => t(`shared.${format}`, { n: preview.counts[format] })),
  ].join(' · ')

  async function save() {
    if (saving.current) return
    saving.current = true
    try {
      const { bankId } = await copy.mutateAsync()
      toast(t(n === 1 ? 'shared.savedOne' : 'shared.saved', { n }))
      await navigate(`/banks/${bankId}`)
    } catch (error) {
      // A code found dead or blocked has changed the page, which says it.
      if (!refusalOf(error)) showError(error)
    } finally {
      saving.current = false
    }
  }

  return (
    <div
      className={cx(
        `hue-${preview.hue}`,
        'on-highlight grid grid-cols-[minmax(0,1fr)] gap-2.5 rounded-[20px] border-2 border-on-hl p-[22px] shadow-[6px_6px_0_var(--on-hl)] phone:p-[18px]',
      )}
    >
      <p className="text-[0.72rem] font-bold tracking-[0.1em] uppercase opacity-75">
        <Filled text={t('shared.eyebrow')} parts={{ code: <span className="num">{formatCode(code)}</span> }} />
      </p>
      <h1 className="wrap-anywhere">{name}</h1>
      <p className="opacity-80 wrap-anywhere">{line}</p>
      {isOwner && (
        <p className="rounded-[10px] bg-warn-soft px-3.5 py-2.5 text-[0.88rem] font-medium text-warn">
          {t('shared.own')}
        </p>
      )}
      {empty && (
        <p id={emptyId} className="font-semibold">
          {t('errors.no_ready_questions')}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2.5">
        <Button
          variant="ink"
          size="big"
          disabled={empty}
          aria-describedby={empty ? emptyId : undefined}
          onClick={() => void navigate(`/s/${code}/test/new`)}
        >
          {t('common.takeTest')}
        </Button>
        {!isOwner && (
          <Button
            variant="ghost-ink"
            disabled={empty || copy.isPending}
            aria-describedby={empty ? emptyId : undefined}
            onClick={() => void (guest ? navigate(loginPath(`/s/${code}`)) : save())}
          >
            {t(guest ? 'shared.guestSave' : myCopyBankId === null ? 'shared.save' : 'shared.saveAgain')}
          </Button>
        )}
        {!isOwner && myCopyBankId !== null && (
          <Button
            variant="ghost-ink"
            className="border-transparent underline"
            onClick={() => void navigate(`/banks/${myCopyBankId}`)}
          >
            {t('shared.openCopy')}
          </Button>
        )}
      </div>
      {!isOwner && (
        <p className="text-[0.88rem] opacity-80">
          {guest ? t('shared.guestNote') : t('shared.copyNote', { name: ownerFirstName })}
        </p>
      )}
    </div>
  )
}

/** One question: what it asks and how, and nothing about its answer. */
function QuestionRow({ question, index }: { question: SharedQuestion; index: number }) {
  const t = useT()

  return (
    <li
      className="grid min-w-0 animate-pop-in gap-2 rounded-card border-[1.5px] border-line bg-surface px-[17px] py-[15px]"
      style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="num text-muted">{question.position}.</span>
        <Pill>{formatLabel(t, question)}</Pill>
      </div>
      <p className="font-bold whitespace-pre-line wrap-anywhere">{question.prompt}</p>
      <p className="text-[0.85rem] text-muted">{t('shared.hidden')}</p>
    </li>
  )
}
