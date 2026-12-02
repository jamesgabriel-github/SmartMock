/* Where the answer goes: four options, True and False, one box, or one box per item. */
import type { KeyboardEvent } from 'react'
import type { Check, TestItem } from '../../api/attempts'
import { cx } from '../../components/cx'
import { useT } from '../../i18n/languageContext'
import type { Draft } from './answers'

type AnswerAreaProps = {
  item: TestItem
  draft: Draft
  /** The grade, once checked. */
  check: Check | null
  /** Checked, or out of time. */
  locked: boolean
  onChange: (draft: Draft) => void
}

const trueFalse = ['True', 'False'] as const

export function AnswerArea({ item, draft, check, locked, onChange }: AnswerAreaProps) {
  const t = useT()

  if (item.runAs === 'multipleChoice') {
    const choices = item.choices ?? []
    return (
      <Options
        label={t('test.choices')}
        options={choices.map((text, i) => ({ text, bubble: 'ABCD'[i] }))}
        picked={draft.choice}
        right={check ? choices.indexOf(check.correctAnswer) : null}
        locked={locked}
        onPick={(choice) => onChange({ ...draft, choice })}
      />
    )
  }

  if (item.runAs === 'trueFalse') {
    const picked = trueFalse.findIndex((word) => word === draft.text)
    return (
      <Options
        label={t('format.trueFalse')}
        sideBySide
        options={[t('answer.true'), t('answer.false')].map((text) => ({ text, bubble: text.charAt(0) }))}
        picked={picked < 0 ? null : picked}
        right={check ? trueFalse.findIndex((word) => word === check.correctAnswer) : null}
        locked={locked}
        onPick={(i) => onChange({ ...draft, text: trueFalse[i] })}
      />
    )
  }

  if (item.runAs === 'identification') {
    return (
      <input
        data-answer
        aria-label={t('test.yourAnswer')}
        placeholder={t('test.typeAnswer')}
        value={draft.text}
        disabled={locked}
        onChange={(e) => onChange({ ...draft, text: e.target.value })}
        autoFocus
        autoComplete="off"
        spellCheck={false}
        className="text-[1.1rem] font-semibold disabled:bg-sunk"
      />
    )
  }

  return (
    <div className="grid gap-2.5">
      {draft.items.map((entry, i) => (
        <div key={i} className="flex items-center gap-2.5">
          <span aria-hidden="true" className="num w-6 flex-none text-right text-muted">
            {i + 1}.
          </span>
          <input
            data-answer
            aria-label={t('test.item', { n: i + 1 })}
            value={entry}
            disabled={locked}
            onChange={(e) => onChange({ ...draft, items: draft.items.map((x, at) => (at === i ? e.target.value : x)) })}
            autoComplete="off"
            spellCheck={false}
            className="disabled:bg-sunk"
          />
        </div>
      ))}
    </div>
  )
}

type OptionsProps = {
  label: string
  options: ReadonlyArray<{ text: string; bubble: string }>
  picked: number | null
  /** The right option, once checked. */
  right: number | null
  locked: boolean
  sideBySide?: boolean
  onPick: (index: number) => void
}

type OptionState = 'idle' | 'picked' | 'right' | 'wrong'

const boxes: Record<OptionState, string> = {
  idle: 'border-line bg-surface enabled:hover:translate-x-[3px] enabled:hover:border-accent',
  picked: 'border-accent bg-accent-soft shadow-[0_3px_0_var(--accent)]',
  right: 'border-good bg-good-soft shadow-[0_3px_0_var(--good)]',
  wrong: 'border-bad bg-bad-soft',
}

const bubbles: Record<OptionState, string> = {
  idle: 'border-muted',
  picked: 'scale-108 border-accent bg-accent text-on-accent',
  right: 'border-good bg-good text-on-accent',
  wrong: 'border-bad bg-bad text-on-accent',
}

const steps: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }

/** A radio group: Tab reaches it once, and the arrows move through it and pick. */
function Options({ label, options, picked, right, locked, sideBySide, onPick }: OptionsProps) {
  function arrows(event: KeyboardEvent<HTMLDivElement>) {
    const step = steps[event.key]
    if (!step || locked) return
    event.preventDefault()
    const radios = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'))
    const at = radios.indexOf(event.target as HTMLButtonElement)
    const next = (at + step + radios.length) % radios.length
    radios[next].focus()
    onPick(next)
  }

  const stateOf = (i: number): OptionState => {
    if (right === null) return i === picked ? 'picked' : 'idle'
    if (i === right) return 'right'
    return i === picked ? 'wrong' : 'idle'
  }

  return (
    <div role="radiogroup" aria-label={label} onKeyDown={arrows} className={cx('grid gap-2.5', sideBySide && 'grid-cols-2')}>
      {options.map((option, i) => {
        const state = stateOf(i)
        return (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={i === picked}
            data-state={state}
            tabIndex={i === (picked ?? 0) ? 0 : -1}
            disabled={locked}
            onClick={() => onPick(i)}
            style={{ animationDelay: `${i * 50}ms` }}
            className={cx(
              'flex min-w-0 animate-pop-in cursor-pointer items-center gap-3.5 rounded-card border-2 px-4 py-3 text-left font-semibold transition-[translate,border-color,background-color,box-shadow] duration-150 ease-soft disabled:cursor-default phone:min-h-11 phone:px-3',
              boxes[state],
            )}
          >
            <span
              aria-hidden="true"
              className={cx(
                'grid size-[30px] flex-none place-items-center rounded-full border-2 font-mono text-[0.8rem] font-bold transition-[scale,background-color,border-color] duration-200 ease-soft',
                bubbles[state],
              )}
            >
              {option.bubble}
            </span>
            <span className="min-w-0 wrap-anywhere">{option.text}</span>
          </button>
        )
      })}
    </div>
  )
}
