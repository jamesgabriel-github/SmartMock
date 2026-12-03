/* Home (docs/05 section 5.2): the greeting and Start a test, four tiles, the last bank tested, the 7-day chart
   and your banks. */
import { useBanks } from '../../api/banks'
import { useProgress } from '../../api/progress'
import { LoadError } from '../../components/LoadError'
import { ContinueCard } from './ContinueCard'
import { Hello } from './Hello'
import { Tiles } from './Tiles'
import { WeekChart } from './WeekChart'
import { YourBanks } from './YourBanks'

export function HomePage() {
  const progress = useProgress()
  const banks = useBanks()

  if (!progress.data || !banks.data) {
    if (!progress.isError && !banks.isError) return null
    return (
      <LoadError
        onRetry={() => {
          void progress.refetch()
          void banks.refetch()
        }}
      />
    )
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-[22px]">
      <Hello progress={progress.data} canTest={banks.data.some((bank) => bank.readyCount > 0)} />
      <Tiles progress={progress.data} banks={banks.data} />
      <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-3.5 [@media(width<=820px)]:grid-cols-[minmax(0,1fr)]">
        <ContinueCard last={progress.data.lastAttempt} banks={banks.data} />
        <WeekChart days={progress.data.last7Days} total={progress.data.answeredLast7Days} />
      </div>
      <YourBanks banks={banks.data} />
    </div>
  )
}
