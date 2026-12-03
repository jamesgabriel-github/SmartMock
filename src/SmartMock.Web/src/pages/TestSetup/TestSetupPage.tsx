/* Test setup (docs/05 section 5.9) for your own banks; SharedSetupPage is the one for a shared bank. Delivery
   joins with voice (Milestone 12). */
import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { useBanks, type BankSummary } from '../../api/banks'
import { useQuestions } from '../../api/questions'
import { Count } from '../../components/Count'
import { EmptyState } from '../../components/EmptyState'
import { Field } from '../../components/Field'
import { LoadError } from '../../components/LoadError'
import { useT } from '../../i18n/languageContext'
import { SetupForm } from './SetupForm'
import { ReadyCount, SetupFrame } from './SetupFrame'
import { useBeginTest } from './useBeginTest'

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
    <SetupFrame
      back={from ? `/banks/${from.id}` : '/banks'}
      hue={bank?.hue ?? 0}
      title={bank ? bank.name : t('setup.pickBank')}
      line={
        bank && (
          <>
            <ReadyCount n={bank.readyCount} />
            <span aria-hidden="true">·</span>
            {bank.bestPercent === null ? (
              <span>{t('setup.noTests')}</span>
            ) : (
              <Count n={bank.bestPercent} text={t('setup.best')} />
            )}
          </>
        )
      }
    >
      {bank ? (
        <OwnSetup banks={testable} bank={bank} onPick={setPicked} />
      ) : (
        <EmptyState>{t('setup.noBanks')}</EmptyState>
      )}
    </SetupFrame>
  )
}

type OwnSetupProps = {
  /** The banks with Ready questions. */
  banks: BankSummary[]
  bank: BankSummary
  onPick: (id: number) => void
}

function OwnSetup({ banks, bank, onPick }: OwnSetupProps) {
  const t = useT()
  const { begin, starting } = useBeginTest()
  const questions = useQuestions(bank.id)
  const idOnly =
    questions.data?.filter((q) => q.status === 'ready' && q.format === 'objective' && !q.canBeMultipleChoice).length ?? 0

  return (
    <SetupForm
      max={bank.readyCount}
      idOnly={idOnly}
      starting={starting}
      onStart={(settings) => void begin(bank, settings)}
      bankField={
        <Field label={t('setup.bank')}>
          {(control) => (
            <select
              {...control}
              className="phone:min-h-11"
              value={bank.id}
              onChange={(e) => onPick(Number(e.target.value))}
            >
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {t('setup.bankOption', { name: b.name, n: b.readyCount })}
                </option>
              ))}
            </select>
          )}
        </Field>
      }
    />
  )
}
