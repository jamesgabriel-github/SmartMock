/* "Pick up where you left off": the bank of the latest test, with Quick practice. Without one that can be
   tested again it offers another bank, or says to make the first. */
import { useNavigate } from 'react-router'
import type { BankSummary } from '../../api/banks'
import type { LastAttempt } from '../../api/progress'
import { Button } from '../../components/Button'
import { cx } from '../../components/cx'
import { agoText } from '../../i18n/dates'
import { useT } from '../../i18n/languageContext'
import { useBeginTest } from '../TestSetup/useBeginTest'

/** The most questions Quick practice asks. */
const QUICK_COUNT = 10

const card =
  'on-highlight grid min-w-0 content-start gap-2.5 rounded-[20px] border-2 border-on-hl p-[22px] shadow-[6px_6px_0_var(--on-hl)] phone:p-[18px]'

const eyebrow = 'text-[0.72rem] font-bold tracking-[0.1em] uppercase opacity-75'

export function ContinueCard({ last, banks }: { last: LastAttempt | null; banks: BankSummary[] }) {
  const t = useT()
  const navigate = useNavigate()
  const { begin, starting } = useBeginTest()
  // Banks come newest first.
  const testable = banks.filter((bank) => bank.readyCount > 0)
  const lastBank = testable.find((bank) => bank.id === last?.bankId)
  const bank = lastBank ?? testable[0]

  if (!bank) {
    return (
      <section className={cx('hue-0', card)}>
        <p className={eyebrow}>{t('home.startHere')}</p>
        <h2 className="text-[1.6rem]">{t('home.firstBank')}</h2>
        <p className="font-medium">{t('home.firstBankHelp')}</p>
        <div className="pt-1">
          <Button variant="ink" size="big" onClick={() => void navigate('/banks')}>
            {t('home.goToBanks')}
          </Button>
        </div>
      </section>
    )
  }

  const quickPractice = () =>
    begin(bank, {
      style: 'multipleChoice',
      mode: 'practice',
      count: Math.min(QUICK_COUNT, bank.readyCount),
      shuffle: true,
      timerMinutes: null,
      delivery: 'text',
    })

  return (
    <section className={cx(`hue-${bank.hue}`, card)}>
      <p className={eyebrow}>{t(lastBank ? 'home.resume' : 'home.startHere')}</p>
      <h2 className="text-[1.6rem]">{bank.name}</h2>
      <p className="font-medium">
        {lastBank && last
          ? t('home.lastTest', {
              ago: agoText(t, new Date(last.finishedAt)),
              p: last.percent,
              b: bank.bestPercent ?? last.percent,
            })
          : t(bank.readyCount === 1 ? 'home.readyOne' : 'home.ready', { n: bank.readyCount })}
      </p>
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <Button variant="ink" size="big" disabled={starting} onClick={() => void quickPractice()}>
          {t('home.quick')}
        </Button>
        <Button variant="ghost-ink" onClick={() => void navigate(`/test/new?bankId=${bank.id}`)}>
          {t('home.settings')}
        </Button>
      </div>
    </section>
  )
}
