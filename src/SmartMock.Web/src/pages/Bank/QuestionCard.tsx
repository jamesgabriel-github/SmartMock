import { useId, useState, type ReactNode } from 'react'
import { useDeleteQuestion, useSetQuestionStatus, type Question } from '../../api/questions'
import { useErrorToast } from '../../api/useErrorToast'
import { Button } from '../../components/Button'
import { cx } from '../../components/cx'
import { Excerpt } from '../../components/Excerpt'
import { InlineConfirm } from '../../components/InlineConfirm'
import { Pill } from '../../components/Pill'
import { useToast } from '../../components/toastContext'
import { useT } from '../../i18n/languageContext'
import { answerText, formatLabel, importFlagLabel, originLabel } from './labels'

type QuestionCardProps = {
  question: Question
  index: number
  onEdit: () => void
  /** True right after its editor closes, so the focus comes back. */
  focusEdit: boolean
  /** Called before a change that can take this card off the list. */
  onLeaving: () => void
  /** Set in select mode: the card is a label for a tick box and has no buttons. */
  selection?: { picked: boolean; onToggle: () => void }
}

const label = 'mr-1.5 text-[0.68rem] font-bold tracking-[0.08em] text-muted uppercase'

/* A draft has a dashed edge in the warning color over a light tint of it, so it stands out while reviewing. */
const draftCard =
  'border-dashed border-[color-mix(in_srgb,var(--warn)_55%,var(--line))] bg-[color-mix(in_srgb,var(--warn-soft)_40%,var(--surface))]'

/* A picked card is solid accent over a light fill, with a 3px shadow under it, lifted 1px. */
const pickedCard =
  'border-solid border-accent bg-[color-mix(in_srgb,var(--accent-soft)_55%,var(--surface))] shadow-[0_3px_0_var(--accent)] -translate-y-px'

const cardBox = 'grid min-w-0 gap-2 rounded-card border-[1.5px] px-[17px] py-[15px]'

/** A paragraph, or a span in select mode, where the card is a label and a paragraph isn't allowed in it. */
function Line({ as: Element, className, children }: { as: 'p' | 'span'; className: string; children: ReactNode }) {
  return <Element className={cx(Element === 'span' && 'block', className)}>{children}</Element>
}

export function QuestionCard({ question, index, onEdit, focusEdit, onLeaving, selection }: QuestionCardProps) {
  const t = useT()
  const toast = useToast()
  const showError = useErrorToast()
  const setStatus = useSetQuestionStatus(question.bankId, question.id)
  const remove = useDeleteQuestion(question.bankId, question.id)
  const [confirming, setConfirming] = useState(false)
  const [cancelled, setCancelled] = useState(false)
  const draft = question.status === 'draft'
  /** An imported draft the paper gave no answer for. It can't be Ready until it has one. */
  const unanswered = !question.answer
  const hintId = useId()
  const Element = selection ? 'span' : 'p'

  function cancel() {
    setConfirming(false)
    setCancelled(true)
  }

  async function changeStatus() {
    if (setStatus.isPending) return
    onLeaving()
    try {
      await setStatus.mutateAsync(draft ? 'ready' : 'draft')
    } catch (error) {
      showError(error, ['status'])
    }
  }

  async function deleteQuestion() {
    if (remove.isPending) return
    onLeaving()
    try {
      await remove.mutateAsync()
      toast(t('question.deleted'))
    } catch (error) {
      cancel()
      showError(error)
    }
  }

  const details = (
    <>
      <div className="flex flex-wrap items-center gap-1.5">
        {selection && (
          <input
            type="checkbox"
            checked={selection.picked}
            onChange={selection.onToggle}
            aria-label={t('question.selectLabel', { prompt: question.prompt })}
            className="mr-1 size-5 cursor-pointer"
          />
        )}
        <Pill tone={draft ? 'warn' : 'good'}>{t(draft ? 'question.draft' : 'question.ready')}</Pill>
        <Pill>{formatLabel(t, question)}</Pill>
        <Pill tone="quiet" wrap>
          {originLabel(t, question)}
        </Pill>
        {question.checkExplanation && <Pill tone="bad">{t('question.checkExplanation')}</Pill>}
        {question.importFlags.map((flag) => (
          <Pill key={flag} tone="warn" wrap>
            {importFlagLabel(t, flag, question)}
          </Pill>
        ))}
      </div>
      <Line as={Element} className="font-bold whitespace-pre-line wrap-anywhere">
        {question.prompt}
      </Line>
      {unanswered ? (
        <Line as={Element} className="text-[0.9rem] font-bold text-warn">
          {t('question.noAnswer')}
        </Line>
      ) : (
        <Line as={Element} className="text-[0.9rem] wrap-anywhere">
          <span className={label}>{t('question.answer')}</span>
          {answerText(t, question)}
          {question.acceptedAnswers.length > 0 && (
            <span className="text-muted"> · {t('question.alsoAccepts', { list: question.acceptedAnswers.join(', ') })}</span>
          )}
        </Line>
      )}
      {question.format === 'objective' && question.wrongOptions.length > 0 && (
        <Line as={Element} className="text-[0.9rem] text-muted wrap-anywhere">
          <span className={label}>{t('question.wrongOptions')}</span>
          {question.wrongOptions.join(' · ')}
        </Line>
      )}
      {question.sourceExcerpt && <Excerpt as={Element} text={question.sourceExcerpt} />}
    </>
  )

  const delay = { animationDelay: `${Math.min(index, 10) * 30}ms` }

  if (selection) {
    return (
      <li
        data-question={question.id}
        // Takes the focus when the card above it leaves the list.
        tabIndex={-1}
        className="min-w-0 animate-pop-in"
        style={delay}
      >
        {/* Anywhere on the card picks it, which is easier to hit than the tick box on a phone. */}
        <label
          className={cx(
            cardBox,
            'cursor-pointer transition-[border-color,box-shadow,translate] duration-150 select-none has-focus-visible:outline-3 has-focus-visible:outline-offset-1 has-focus-visible:outline-accent-soft',
            selection.picked ? pickedCard : draft ? draftCard : 'border-line bg-surface hover:border-accent/45',
          )}
        >
          {details}
        </label>
      </li>
    )
  }

  return (
    <li
      data-question={question.id}
      // Takes the focus when the card above it leaves the list.
      tabIndex={-1}
      className={cx(
        cardBox,
        'animate-pop-in transition-shadow duration-200 hover:shadow-raised',
        draft ? draftCard : 'border-line bg-surface',
      )}
      style={delay}
    >
      {details}
      {confirming ? (
        <InlineConfirm
          question={t('question.deleteConfirm')}
          confirmLabel={t('common.delete')}
          cancelLabel={t('common.cancel')}
          onConfirm={() => void deleteQuestion()}
          onCancel={cancel}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-1 border-t border-dashed border-line pt-2.5">
          {/* One button in both states, so the focus stays on it when the status changes. */}
          <Button
            size="sm"
            variant={draft ? 'primary' : 'ghost'}
            disabled={draft && unanswered}
            aria-describedby={draft && unanswered ? hintId : undefined}
            onClick={() => void changeStatus()}
          >
            {t(draft ? 'question.markReady' : 'question.backToDraft')}
          </Button>
          {draft && unanswered && (
            <span id={hintId} className="text-[0.8rem] font-bold text-warn">
              {t('question.addAnswerFirst')}
            </span>
          )}
          <Button size="sm" autoFocus={focusEdit} onClick={onEdit}>
            {t('question.edit')}
          </Button>
          <Button className="ml-auto" variant="danger-text" size="sm" autoFocus={cancelled} onClick={() => setConfirming(true)}>
            {t('common.delete')}
          </Button>
        </div>
      )}
    </li>
  )
}
