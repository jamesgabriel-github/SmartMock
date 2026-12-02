import { useState } from 'react'
import { useDeleteQuestion, type Question } from '../../api/questions'
import { useErrorToast } from '../../api/useErrorToast'
import { Button } from '../../components/Button'
import { Excerpt } from '../../components/Excerpt'
import { InlineConfirm } from '../../components/InlineConfirm'
import { Pill } from '../../components/Pill'
import { useToast } from '../../components/toastContext'
import { useT } from '../../i18n/languageContext'
import { answerText, formatLabel } from './labels'

type QuestionCardProps = {
  question: Question
  index: number
  onEdit: () => void
  /** True right after its editor closes, so the focus comes back. */
  focusEdit: boolean
}

const label = 'mr-1.5 text-[0.68rem] font-bold tracking-[0.08em] text-muted uppercase'

export function QuestionCard({ question, index, onEdit, focusEdit }: QuestionCardProps) {
  const t = useT()
  const toast = useToast()
  const showError = useErrorToast()
  const remove = useDeleteQuestion(question.bankId, question.id)
  const [confirming, setConfirming] = useState(false)
  const [cancelled, setCancelled] = useState(false)

  function cancel() {
    setConfirming(false)
    setCancelled(true)
  }

  async function deleteQuestion() {
    if (remove.isPending) return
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
      className="grid min-w-0 animate-pop-in gap-2 rounded-card border-[1.5px] border-line bg-surface px-[17px] py-[15px] transition-shadow duration-200 hover:shadow-raised"
      style={{ animationDelay: `${Math.min(index, 10) * 30}ms` }}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <Pill tone={question.status === 'draft' ? 'warn' : 'good'}>
          {t(question.status === 'draft' ? 'question.draft' : 'question.ready')}
        </Pill>
        <Pill>{formatLabel(t, question)}</Pill>
        {/* The generated pill, with its rule and score, comes with draft review (Milestone 7). */}
        {question.origin === 'manual' && <Pill tone="quiet">{t('question.manual')}</Pill>}
        {question.checkExplanation && <Pill tone="bad">{t('question.checkExplanation')}</Pill>}
      </div>
      <p className="font-bold whitespace-pre-line wrap-anywhere">{question.prompt}</p>
      <p className="text-[0.9rem] wrap-anywhere">
        <span className={label}>{t('question.answer')}</span>
        {answerText(t, question)}
        {question.acceptedAnswers.length > 0 && (
          <span className="text-muted"> · {t('question.alsoAccepts', { list: question.acceptedAnswers.join(', ') })}</span>
        )}
      </p>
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
          <Button size="sm" autoFocus={focusEdit} onClick={onEdit}>
            {t('question.edit')}
          </Button>
          <span className="flex-1" />
          <Button variant="danger-text" size="sm" autoFocus={cancelled} onClick={() => setConfirming(true)}>
            {t('common.delete')}
          </Button>
        </div>
      )}
    </li>
  )
}
