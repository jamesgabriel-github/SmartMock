/* What a run made: the summary with Save, the text it read, the questions with a tick box each, and the
   sentences it skipped (docs/05 section 5.6). */
import { useId, useState } from 'react'
import { useSaveDrafts, type GeneratedQuestion, type SkippedSentence, type Source } from '../../../api/sources'
import { useErrorToast } from '../../../api/useErrorToast'
import { Button } from '../../../components/Button'
import { Count } from '../../../components/Count'
import { cx } from '../../../components/cx'
import { Excerpt } from '../../../components/Excerpt'
import { Pill } from '../../../components/Pill'
import { useToast } from '../../../components/toastContext'
import { useLanguage } from '../../../i18n/languageContext'
import { htmlLang } from '../../../i18n/t'
import { answerText, formatLabel, ruleLabel, skipLabel } from '../labels'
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
  /** The questions that were unticked. Everything starts ticked. */
  const [left, setLeft] = useState<Set<number>>(new Set())
  const picked = questions.map((_, index) => index).filter((index) => !left.has(index))
  const label = source.kind === 'text' ? t('gen.pastedText') : source.label

  function toggle(index: number) {
    setLeft((current) => {
      const next = new Set(current)
      if (!next.delete(index)) next.add(index)
      return next
    })
  }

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
          <PickCard
            key={index}
            question={question}
            index={index}
            picked={!left.has(index)}
            onToggle={() => toggle(index)}
          />
        ))}
      </ul>

      {skipped.length > 0 && <Skipped sentences={skipped} />}
    </div>
  )
}

function Skipped({ sentences }: { sentences: SkippedSentence[] }) {
  const { t } = useLanguage()

  return (
    <section className="grid min-w-0 gap-2 rounded-card border-[1.5px] border-dashed border-line px-[18px] py-4">
      <h3>
        {t('gen.skippedTitle')} <span className="num text-muted">{sentences.length}</span>
      </h3>
      <ul className="grid gap-2">
        {sentences.map((skip) => (
          <li
            key={skip.sentenceIndex}
            className="grid grid-cols-[220px_minmax(0,1fr)] gap-x-3 text-[0.88rem] phone:grid-cols-1"
          >
            <span className="font-bold text-warn">{skipLabel(t, skip.reason)}</span>
            <span className="wrap-anywhere">{skip.sentence}</span>
          </li>
        ))}
      </ul>
    </section>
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

type PickCardProps = { question: GeneratedQuestion; index: number; picked: boolean; onToggle: () => void }

/** One generated question. The whole card ticks and unticks it. */
function PickCard({ question, index, picked, onToggle }: PickCardProps) {
  const { t } = useLanguage()
  const prompt = useId()

  return (
    <li className="min-w-0 animate-pop-in" style={{ animationDelay: `${Math.min(index, 10) * 60}ms` }}>
      <label
        className={cx(
          'grid min-w-0 cursor-pointer gap-2 rounded-card border-[1.5px] bg-surface px-[17px] py-[15px] transition-[border-color,opacity] duration-200',
          picked ? 'border-accent' : 'border-line opacity-50',
        )}
      >
        <span className="flex flex-wrap items-center gap-1.5">
          <input type="checkbox" checked={picked} onChange={onToggle} aria-labelledby={prompt} className="mr-1" />
          <Pill>{formatLabel(t, question)}</Pill>
          <Pill tone="quiet">
            {t('gen.ruleScore', { rule: ruleLabel(t, question.rule), score: question.score.toFixed(2) })}
          </Pill>
        </span>
        <span id={prompt} className="block font-bold wrap-anywhere">
          {question.prompt}
        </span>
        <span className="block text-[0.9rem] wrap-anywhere">
          <span className="mr-1.5 text-[0.68rem] font-bold tracking-[0.08em] text-muted uppercase">
            {t('question.answer')}
          </span>
          {answerText(t, question)}
          {question.options.length > 0 && (
            <span className="text-muted"> · {t('gen.wrong', { options: question.options.join(', ') })}</span>
          )}
        </span>
        <Excerpt as="span" text={question.source.rewritten || question.source.sentence} />
      </label>
    </li>
  )
}
