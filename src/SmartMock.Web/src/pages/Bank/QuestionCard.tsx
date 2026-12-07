import { useId, useState } from 'react'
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
}

const label = 'mr-1.5 text-[0.68rem] font-bold tracking-[0.08em] text-muted uppercase'

/* A draft has a dashed edge in the warning color over a light tint of it, so it stands out while reviewing. */
const draftCard =
  'border-dashed border-[color-mix(in_srgb,var(--warn)_55%,var(--line))] bg-[color-mix(in_srgb,var(--warn-soft)_40%,var(--surface))]'

export function QuestionCard({ question, index, onEdit, focusEdit, onLeaving }: QuestionCardProps) {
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

  return (
    <li
      data-question={question.id}
      // Takes the focus when the card above it leaves the list.
      tabIndex={-1}
      className={cx(
        'grid min-w-0 animate-pop-in gap-2 rounded-card border-[1.5px] px-[17px] py-[15px] transition-shadow duration-200 hover:shadow-raised',
        draft ? draftCard : 'border-line bg-surface',
      )}
      style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }}
    >
      <div className="flex flex-wrap items-center gap-1.5">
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
      <p className="font-bold whitespace-pre-line wrap-anywhere">{question.prompt}</p>
      {unanswered ? (
        <p className="text-[0.9rem] font-bold text-warn">{t('question.noAnswer')}</p>
      ) : (
        <p className="text-[0.9rem] wrap-anywhere">
          <span className={label}>{t('question.answer')}</span>
          {answerText(t, question)}
          {question.acceptedAnswers.length > 0 && (
            <span className="text-muted"> · {t('question.alsoAccepts', { list: question.acceptedAnswers.join(', ') })}</span>
          )}
        </p>
      )}
      {question.format === 'objective' && question.wrongOptions.length > 0 && (
        <p className="text-[0.9rem] text-muted wrap-anywhere">
          <span className={label}>{t('question.wrongOptions')}</span>
          {question.wrongOptions.join(' · ')}
        </p>
      )}
      {question.sourceExcerpt && <Excerpt text={question.sourceExcerpt} />}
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
