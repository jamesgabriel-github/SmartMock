/* Test setup (docs/05 section 5.9), for your own banks. Delivery joins with voice (Milestone 12), and shared
   banks with sharing (Milestones 10 and 11). */
import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router'
import { useStartTest, type TestMode, type TestStyle } from '../../api/attempts'
import { banksKey, useBanks, type BankSummary } from '../../api/banks'
import { useQuestions } from '../../api/questions'
import { useErrorToast } from '../../api/useErrorToast'
import { Button } from '../../components/Button'
import { ChoiceCards } from '../../components/ChoiceCards'
import { Count } from '../../components/Count'
import { Crumb } from '../../components/Crumb'
import { cx } from '../../components/cx'
import { EmptyState } from '../../components/EmptyState'
import { Field } from '../../components/Field'
import { LoadError } from '../../components/LoadError'
import { useT } from '../../i18n/languageContext'

/** The number of questions a test starts with, when the bank has that many. */
const DEFAULT_COUNT = 10

const TIMERS = [5, 10, 15, 30, 60]

const fields = ['count', 'timerMinutes', 'style', 'mode', 'delivery']

export function TestSetupPage() {
  const banks = useBanks()
  const [search] = useSearchParams()

  if (!banks.data) return banks.isError ? <LoadError onRetry={() => void banks.refetch()} /> : null
  return <Setup banks={banks.data} asked={Number(search.get('bankId'))} />
}

/** @param asked The bank in ?bankId=, if any. */
function Setup({ banks, asked }: { banks: BankSummary[]; asked: number }) {
  const t = useT()
  const [picked, setPicked] = useState(asked)
  const testable = banks.filter((bank) => bank.readyCount > 0)
  const bank = testable.find((b) => b.id === picked) ?? testable[0]
  // Back goes where the setup was opened from.
  const from = banks.find((b) => b.id === asked)

  return (
    <div className="mx-auto grid w-full max-w-[680px] grid-cols-[minmax(0,1fr)] gap-[22px]">
      <Crumb to={from ? `/banks/${from.id}` : '/banks'}>{t('setup.back')}</Crumb>
      <Head bank={bank} />
      {bank ? (
        <SetupForm banks={testable} bank={bank} onPick={setPicked} />
      ) : (
        <EmptyState>{t('setup.noBanks')}</EmptyState>
      )}
    </div>
  )
}

/** The band in the bank's hue. */
function Head({ bank }: { bank: BankSummary | undefined }) {
  const t = useT()

  return (
    <div
      className={cx(
        `hue-${bank?.hue ?? 0}`,
        'on-highlight rounded-[20px] border-2 border-on-hl px-[22px] py-5 shadow-[6px_6px_0_var(--on-hl)] phone:p-[18px]',
      )}
    >
      <p className="text-[0.72rem] font-bold tracking-[0.1em] uppercase opacity-75">{t('setup.eyebrow')}</p>
      <h1>{bank ? bank.name : t('setup.pickBank')}</h1>
      {bank && (
        <p className="mt-1.5 flex flex-wrap gap-x-2 opacity-80">
          <Count n={bank.readyCount} text={t(bank.readyCount === 1 ? 'setup.readyCountOne' : 'setup.readyCount')} />
          <span aria-hidden="true">·</span>
          {bank.bestPercent === null ? (
            <span>{t('setup.noTests')}</span>
          ) : (
            <Count n={bank.bestPercent} text={t('setup.best')} />
          )}
        </p>
      )}
    </div>
  )
}

type SetupFormProps = {
  /** The banks with Ready questions. */
  banks: BankSummary[]
  bank: BankSummary
  onPick: (id: number) => void
}

function SetupForm({ banks, bank, onPick }: SetupFormProps) {
  const t = useT()
  const navigate = useNavigate()
  const client = useQueryClient()
  const showError = useErrorToast()
  const start = useStartTest()
  const [style, setStyle] = useState<TestStyle>('multipleChoice')
  const [mode, setMode] = useState<TestMode>('practice')
  /** What's in the number field: null until it's changed, '' while it's being retyped. */
  const [typed, setTyped] = useState<string | null>(null)
  const [timer, setTimer] = useState<number | null>(null)
  const [shuffle, setShuffle] = useState(true)

  const max = bank.readyCount
  // A smaller bank holds the number down, and a bigger one gives it back.
  const count = Math.min(typed ? Number(typed) : DEFAULT_COUNT, max)

  const questions = useQuestions(bank.id)
  const idOnly =
    questions.data?.filter((q) => q.status === 'ready' && q.format === 'objective' && !q.canBeMultipleChoice).length ?? 0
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

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (start.isPending) return
    try {
      const test = await start.mutateAsync({
        bankId: bank.id,
        style,
        mode,
        count,
        shuffle,
        timerMinutes: timer,
        delivery: 'text',
      })
      await navigate(`/test/${test.attemptId}`)
    } catch (error) {
      // The banks have been read again by now, so this is the number the bank really has.
      const now = client.getQueryData<BankSummary[]>(banksKey)?.find((b) => b.id === bank.id)
      showError(error, fields, { max: now?.readyCount ?? max })
    }
  }

  const startText =
    mode === 'exam'
      ? count === 1 ? 'setup.startExamOne' : 'setup.startExam'
      : count === 1 ? 'setup.startPracticeOne' : 'setup.startPractice'

  return (
    <form
      onSubmit={(event) => void submit(event)}
      noValidate
      className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 rounded-[20px] border border-line bg-surface p-[22px] shadow-raised phone:p-4"
    >
      <Field label={t('setup.bank')}>
        {(control) => (
          <select {...control} value={bank.id} onChange={(e) => onPick(Number(e.target.value))}>
            {banks.map((b) => (
              <option key={b.id} value={b.id}>
                {t('setup.bankOption', { name: b.name, n: b.readyCount })}
              </option>
            ))}
          </select>
        )}
      </Field>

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

      <div className="pt-1.5">
        <Button type="submit" variant="primary" size="big" disabled={start.isPending} className="phone:w-full">
          {t(startText, { n: count })}
        </Button>
      </div>
    </form>
  )
}
