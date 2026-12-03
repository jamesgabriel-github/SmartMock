/* The settings of a new test (docs/05 section 5.9), for your own banks and shared ones. */
import { useState, type FormEvent, type ReactNode } from 'react'
import type { TestDelivery, TestMode, TestSettings, TestStyle } from '../../api/attempts'
import { Button } from '../../components/Button'
import { ChoiceCards } from '../../components/ChoiceCards'
import { Field } from '../../components/Field'
import { useT } from '../../i18n/languageContext'
import { canSpeak } from '../TakeTest/speech'
import { DeliveryField } from './DeliveryField'

/** The number of questions a test starts with, when the bank has that many. */
const DEFAULT_COUNT = 10

const TIMERS = [5, 10, 15, 30, 60]

type SetupFormProps = {
  /** The list to pick a bank from. A shared bank has none. */
  bankField?: ReactNode
  /** The bank's Ready questions, at least 1. */
  max: number
  /** Those that can't run as multiple choice, for want of 3 wrong options. */
  idOnly: number
  /** A guest can only type or tap. */
  guest?: boolean
  starting: boolean
  onStart: (settings: TestSettings) => void
}

export function SetupForm({ bankField, max, idOnly, guest = false, starting, onStart }: SetupFormProps) {
  const t = useT()
  const [style, setStyle] = useState<TestStyle>('multipleChoice')
  const [mode, setMode] = useState<TestMode>('practice')
  /** What's in the number field: null until it's changed, '' while it's being retyped. */
  const [typed, setTyped] = useState<string | null>(null)
  const [timer, setTimer] = useState<number | null>(null)
  const [shuffle, setShuffle] = useState(true)
  const [picked, setPicked] = useState<TestDelivery>('text')

  const voiceOffered = !guest && canSpeak()
  const delivery = voiceOffered ? picked : 'text'

  // A smaller bank holds the number down, and a bigger one gives it back.
  const count = Math.min(typed ? Number(typed) : DEFAULT_COUNT, max)

  const styleHint = [
    style === 'multipleChoice' && idOnly > 0
      ? t(idOnly === 1 ? 'setup.idOnlyOne' : 'setup.idOnly', { n: idOnly })
      : null,
    t('setup.ownFormat'),
  ]
    .filter(Boolean)
    .join(' ')

  function typeCount(value: string) {
    const number = Number.parseInt(value, 10)
    setTyped(Number.isNaN(number) ? '' : String(Math.max(1, Math.min(number, max))))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    onStart({ style, mode, count, shuffle, timerMinutes: timer, delivery })
  }

  const startText =
    mode === 'exam'
      ? count === 1 ? 'setup.startExamOne' : 'setup.startExam'
      : count === 1 ? 'setup.startPracticeOne' : 'setup.startPractice'

  return (
    <form
      onSubmit={submit}
      noValidate
      className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 rounded-[20px] border border-line bg-surface p-[22px] shadow-raised phone:p-4"
    >
      {bankField}

      <ChoiceCards<TestStyle>
        label={t('setup.style')}
        hint={styleHint}
        value={style}
        options={[
          { value: 'multipleChoice', title: t('style.multipleChoice'), help: t('setup.multipleChoiceHelp') },
          { value: 'identification', title: t('style.identification'), help: t('setup.identificationHelp') },
        ]}
        onChange={setStyle}
      />

      <ChoiceCards<TestMode>
        label={t('setup.mode')}
        value={mode}
        options={[
          { value: 'practice', title: t('mode.practice'), help: t('setup.practiceHelp') },
          { value: 'exam', title: t('mode.exam'), help: t('setup.examHelp') },
        ]}
        onChange={setMode}
      />

      <div className="grid grid-cols-2 items-end gap-3.5 phone:grid-cols-1">
        <Field label={t('setup.count', { n: max })}>
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="numeric"
              min={1}
              max={max}
              value={typed === '' ? '' : count}
              onChange={(e) => typeCount(e.target.value)}
              onBlur={() => setTyped((current) => current || null)}
              className="num"
            />
          )}
        </Field>
        <Field label={t('setup.timer')}>
          {(control) => (
            <select
              {...control}
              className="phone:min-h-11"
              value={timer ?? ''}
              onChange={(e) => setTimer(e.target.value === '' ? null : Number(e.target.value))}
            >
              <option value="">{t('setup.noTimer')}</option>
              {TIMERS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {t('setup.minutes', { n: minutes })}
                </option>
              ))}
            </select>
          )}
        </Field>
      </div>

      <label className="inline-flex cursor-pointer items-center gap-2 justify-self-start text-[0.9rem] font-semibold phone:min-h-11">
        <input type="checkbox" checked={shuffle} onChange={(e) => setShuffle(e.target.checked)} />
        {t('setup.shuffle')}
      </label>

      <DeliveryField value={delivery} guest={guest} voiceOffered={voiceOffered} onChange={setPicked} />

      <div className="pt-1.5">
        <Button type="submit" variant="primary" size="big" disabled={starting} className="phone:w-full">
          {t(startText, { n: count })}
        </Button>
      </div>
    </form>
  )
}
