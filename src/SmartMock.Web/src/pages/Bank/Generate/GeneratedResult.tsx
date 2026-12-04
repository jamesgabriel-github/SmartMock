/* What a run made: the summary with Save, the text it read, the questions with a tick box each, and the
   sentences it skipped (docs/05 section 5.6). */
import { useId, useState } from 'react'
import { useSaveDrafts, type GeneratedQuestion, type Source } from '../../../api/sources'
import { useErrorToast } from '../../../api/useErrorToast'
import { Button } from '../../../components/Button'
import { Count } from '../../../components/Count'
import { Excerpt } from '../../../components/Excerpt'
import { Pill } from '../../../components/Pill'
import { useToast } from '../../../components/toastContext'
import { useLanguage } from '../../../i18n/languageContext'
import { htmlLang } from '../../../i18n/t'
import { answerText, formatLabel, ruleLabel, skipLabel } from '../labels'
import { pickLabel, usePicked } from '../pick'
import { PickCard, SkippedList } from '../PickCard'
import { MAX_TEXT_CHARS } from './checkSource'

type ResultProps = {
  bankId: number
  source: Source
  onSaved: () => void
  /** Takes the text that was read back into Paste text. */
  onEditText: (text: string) => void
}

export function GeneratedResult({ bankId, source, onSaved, onEditText }: ResultProps) {
  const { t, language } = useLanguage()
  const toast = useToast()
  const showError = useErrorToast()
  const save = useSaveDrafts(bankId, source.id)
  const questions = source.result?.questions ?? []
  const skipped = source.result?.skipped ?? []
  const sentences = source.sentences?.length ?? 0
  const { picked, isPicked, toggle } = usePicked(questions.length)
  const label = source.kind === 'text' ? t('gen.pastedText') : source.label

  async function saveDrafts() {
    if (save.isPending) return
    try {
      const { created } = await save.mutateAsync(picked)
      toast(t(created === 1 ? 'gen.savedOne' : 'gen.saved', { n: created }))
      onSaved()
    } catch (error) {
      showError(error, ['indexes'])
    }
  }

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
      {/* Pinned under the header, which is shorter on phones. */}
      <div className="sticky top-[calc(env(safe-area-inset-top,0px)+58px)] z-10 flex flex-wrap items-center justify-between gap-3 bg-bg py-2.5 phone:top-[calc(env(safe-area-inset-top,0px)+50px)]">
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
          <Count n={questions.length} text={t(questions.length === 1 ? 'gen.questionsOne' : 'gen.questions')} />
          <Count n={sentences} text={t(sentences === 1 ? 'gen.fromSentencesOne' : 'gen.fromSentences')} />
          <span className="text-muted wrap-anywhere">· {label}</span>
        </p>
        <Button variant="primary" disabled={picked.length === 0 || save.isPending} onClick={() => void saveDrafts()}>
          {t('gen.save', { n: picked.length })}
        </Button>
      </div>

      {source.textTruncated && (
        <p className="rounded-input bg-warn-soft px-3.5 py-2.5 text-[0.88rem] font-medium text-warn">
          {t('gen.truncated', { n: new Intl.NumberFormat(`${htmlLang[language]}-PH`).format(MAX_TEXT_CHARS) })}
        </p>
      )}

      {source.kind !== 'text' && source.text && <TextRead text={source.text} onEdit={onEditText} />}

      <ul className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5">
        {questions.map((question, index) => (
          <GeneratedCard
            key={index}
            question={question}
            index={index}
            picked={isPicked(index)}
            onToggle={() => toggle(index)}
          />
        ))}
      </ul>

      {skipped.length > 0 && (
        <SkippedList
          title={t('gen.skippedTitle')}
          items={skipped.map((skip) => ({ key: skip.sentenceIndex, reason: skipLabel(t, skip.reason), text: skip.sentence }))}
        />
      )}
    </div>
  )
}

/** For a web page or a file: what SmartMock read, so a page that came out messy can be fixed by hand. */
function TextRead({ text, onEdit }: { text: string; onEdit: (text: string) => void }) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const panel = useId()

  return (
    <div className="grid min-w-0 justify-items-start gap-2">
      <Button size="sm" aria-expanded={open} aria-controls={open ? panel : undefined} onClick={() => setOpen(!open)}>
        {t('gen.seeText')}
      </Button>
      {open && (
        <div id={panel} className="grid w-full min-w-0 justify-items-start gap-2.5">
          <div
            tabIndex={0}
            role="region"
            aria-label={t('gen.seeText')}
            className="max-h-80 w-full overflow-y-auto rounded-input border-[1.5px] border-line bg-surface px-3.5 py-3 text-[0.88rem] whitespace-pre-line wrap-anywhere"
          >
            {text}
          </div>
          <Button size="sm" onClick={() => onEdit(text)}>
            {t('gen.editAgain')}
          </Button>
        </div>
      )}
    </div>
  )
}

type GeneratedCardProps = { question: GeneratedQuestion; index: number; picked: boolean; onToggle: () => void }

function GeneratedCard({ question, ...card }: GeneratedCardProps) {
  const { t } = useLanguage()

  return (
    <PickCard
      {...card}
      prompt={question.prompt}
      pills={
        <>
          <Pill>{formatLabel(t, question)}</Pill>
          <Pill tone="quiet">
            {t('gen.ruleScore', { rule: ruleLabel(t, question.rule), score: question.score.toFixed(2) })}
          </Pill>
        </>
      }
    >
      <span className="block text-[0.9rem] wrap-anywhere">
        <span className={pickLabel}>{t('question.answer')}</span>
        {answerText(t, question)}
        {question.options.length > 0 && (
          <span className="text-muted"> · {t('gen.wrong', { options: question.options.join(', ') })}</span>
        )}
      </span>
      <Excerpt as="span" text={question.source.rewritten || question.source.sentence} />
    </PickCard>
  )
}
