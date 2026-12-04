/* The question editor (docs/05 section 5.5): a card in the list, for a new question or in place of one. */
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../../api/client'
import { errorCode, errorText } from '../../api/errorText'
import { useSaveQuestion, type Question, type QuestionFormat } from '../../api/questions'
import { useErrorToast } from '../../api/useErrorToast'
import { Button } from '../../components/Button'
import { Excerpt } from '../../components/Excerpt'
import { Field } from '../../components/Field'
import { Tabs } from '../../components/Tabs'
import { useToast } from '../../components/toastContext'
import { useT } from '../../i18n/languageContext'
import { importCheckText } from './labels'
import {
  draftFrom,
  explanationNeedsChecking,
  MAX_WRONG_OPTIONS,
  problem,
  toInput,
  type QuestionDraft,
} from './questionForm'

type QuestionEditorProps = {
  bankId: number
  /** The question being edited, or nothing for a new one. */
  question?: Question
  /** After saving or Cancel. */
  onDone: (saved: boolean) => void
}

const fields = ['format', 'prompt', 'answer', 'items', 'wrongOptions']
const groupLabel = 'text-[0.88rem] font-bold'
const hint = 'text-[0.8rem] text-muted'

export function QuestionEditor({ bankId, question, onDone }: QuestionEditorProps) {
  const t = useT()
  const toast = useToast()
  const showError = useErrorToast()
  const save = useSaveQuestion(bankId, question?.id)
  const [draft, setDraft] = useState(() => draftFrom(question))
  const [error, setError] = useState<string | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const headingId = useId()

  // The button that opened the editor may be gone. The heading takes the focus, so no keyboard pops up.
  useEffect(() => {
    heading.current?.focus()
  }, [])

  const set = <K extends keyof QuestionDraft>(key: K, value: QuestionDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }))

  const input = toInput(draft)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (save.isPending) return

    const found = problem(input)
    setError(found)
    if (found) return

    try {
      await save.mutateAsync(input)
      toast(t(question ? 'question.saved' : 'question.added'))
      onDone(true)
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === 'validation_failed') setError(errorCode(failure, fields))
      else showError(failure)
    }
  }

  return (
    <form
      onSubmit={(event) => void submit(event)}
      aria-labelledby={headingId}
      noValidate
      className="grid min-w-0 animate-pop gap-3.5 rounded-card border-2 border-accent bg-surface p-[18px] shadow-[0_0_0_5px_var(--accent-soft)]"
    >
      <h2 id={headingId} ref={heading} tabIndex={-1} className="font-body text-[0.95rem] tracking-normal outline-none">
        {t(question ? 'editor.edit' : 'editor.new')}
        {question && question.origin !== 'manual' && (
          <span className="font-normal text-muted">
            {' '}
            · {t(question.origin === 'imported' ? 'editor.imported' : 'editor.generated')}
          </span>
        )}
      </h2>

      {question && question.importFlags.length > 0 && (
        <div className="grid gap-1.5 rounded-input bg-warn-soft px-3.5 py-2.5 text-[0.88rem] font-medium text-warn wrap-anywhere">
          <ul className="grid gap-1.5">
            {question.importFlags.map((flag) => (
              <li key={flag}>{importCheckText(t, flag, question)}</li>
            ))}
          </ul>
          <p className="text-[0.8rem]">{t('importCheck.clears')}</p>
        </div>
      )}

      <div className="grid justify-items-start gap-1.5">
        <span className={groupLabel}>{t('editor.format')}</span>
        <Tabs<QuestionFormat>
          label={t('editor.format')}
          value={draft.format}
          options={[
            { value: 'objective', label: t('format.objective') },
            { value: 'enumeration', label: t('format.enumeration') },
            { value: 'trueFalse', label: t('format.trueFalse') },
          ]}
          onChange={(format) => set('format', format)}
          // The names differ a lot in length: equal segments would wrap the longest one even with room to spare.
          className="max-w-full [&>button]:flex-auto"
        />
      </div>

      <Field
        label={t(draft.format === 'trueFalse' ? 'editor.statement' : 'editor.question')}
        hint={draft.format === 'objective' ? t('editor.blankHint') : undefined}
      >
        {(control) => <textarea {...control} rows={2} value={draft.prompt} onChange={(e) => set('prompt', e.target.value)} />}
      </Field>

      {draft.format === 'objective' && <ObjectiveFields draft={draft} set={set} />}
      {draft.format === 'enumeration' && <ItemFields items={draft.items} onChange={(items) => set('items', items)} />}
      {draft.format === 'trueFalse' && (
        <div className="grid justify-items-start gap-1.5">
          <span className={groupLabel}>{t('question.answer')}</span>
          <Tabs<QuestionDraft['truth']>
            label={t('question.answer')}
            value={draft.truth}
            options={[
              { value: 'True', label: t('answer.true') },
              { value: 'False', label: t('answer.false') },
            ]}
            onChange={(truth) => set('truth', truth)}
            className="min-w-[220px]"
          />
        </div>
      )}

      <Field label={t('editor.explanation')} hint={t('editor.explanationHint')}>
        {(control) => (
          <textarea {...control} rows={2} value={draft.explanation} onChange={(e) => set('explanation', e.target.value)} />
        )}
      </Field>

      {explanationNeedsChecking(question, input) && (
        <p role="status" className="rounded-input bg-warn-soft px-3.5 py-2.5 text-[0.88rem] font-medium text-warn">
          {t('editor.explanationWarning')}
        </p>
      )}

      {question?.sourceExcerpt && (
        <div className="grid gap-1">
          <span className={groupLabel}>{t('editor.source')}</span>
          <Excerpt text={question.sourceExcerpt} />
        </div>
      )}

      {error && (
        <p role="alert" className="text-[0.88rem] font-semibold text-bad">
          {errorText(t, error)}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={save.isPending}>
          {t('editor.save')}
        </Button>
        <Button variant="ghost" onClick={() => onDone(false)}>
          {t('common.cancel')}
        </Button>
      </div>
    </form>
  )
}

type Setter = <K extends keyof QuestionDraft>(key: K, value: QuestionDraft[K]) => void

function ObjectiveFields({ draft, set }: { draft: QuestionDraft; set: Setter }) {
  const t = useT()
  const labelId = useId()
  const hintId = useId()
  const missing = MAX_WRONG_OPTIONS - draft.wrongOptions.filter((option) => option.trim()).length

  return (
    <>
      <div className="grid grid-cols-2 items-start gap-3.5 phone:grid-cols-1">
        <Field label={t('editor.correctAnswer')}>
          {(control) => <input {...control} value={draft.answer} onChange={(e) => set('answer', e.target.value)} />}
        </Field>
        <Field label={t('editor.alsoAccept')} hint={t('editor.alsoAcceptHint')}>
          {(control) => <input {...control} value={draft.alternates} onChange={(e) => set('alternates', e.target.value)} />}
        </Field>
      </div>
      <div role="group" aria-labelledby={labelId} aria-describedby={hintId} className="grid min-w-0 gap-1.5">
        <span id={labelId} className={groupLabel}>
          {t('question.wrongOptions')}
        </span>
        <div className="grid grid-cols-3 gap-2 phone:grid-cols-1">
          {draft.wrongOptions.map((option, index) => (
            <input
              key={index}
              aria-label={t('editor.wrongOption', { n: index + 1 })}
              value={option}
              onChange={(e) =>
                set('wrongOptions', draft.wrongOptions.map((other, i) => (i === index ? e.target.value : other)))
              }
            />
          ))}
        </div>
        <div id={hintId} className={hint}>
          {missing > 0 ? t('editor.wrongNeeds', { n: missing }) : t('editor.wrongEnough')}
        </div>
      </div>
    </>
  )
}

/** Enumeration items, in any order. At least 2 rows stay. */
function ItemFields({ items, onChange }: { items: string[]; onChange: (items: string[]) => void }) {
  const t = useT()
  const labelId = useId()
  const [added, setAdded] = useState(false)

  return (
    <div role="group" aria-labelledby={labelId} className="grid min-w-0 gap-2">
      <span id={labelId} className={groupLabel}>
        {t('editor.items')}
      </span>
      {items.map((item, index) => (
        <div key={index} className="flex items-center gap-2">
          <input
            aria-label={t('editor.item', { n: index + 1 })}
            value={item}
            autoFocus={added && index === items.length - 1}
            onChange={(e) => onChange(items.map((other, i) => (i === index ? e.target.value : other)))}
          />
          {items.length > 2 && (
            <Button
              variant="ghost"
              size="sm"
              aria-label={t('editor.removeItem', { n: index + 1 })}
              onClick={() => {
                setAdded(false)
                onChange(items.filter((_, i) => i !== index))
              }}
            >
              {t('editor.remove')}
            </Button>
          )}
        </div>
      ))}
      <Button
        size="sm"
        className="justify-self-start"
        onClick={() => {
          setAdded(true)
          onChange([...items, ''])
        }}
      >
        {t('editor.addItem')}
      </Button>
    </div>
  )
}
