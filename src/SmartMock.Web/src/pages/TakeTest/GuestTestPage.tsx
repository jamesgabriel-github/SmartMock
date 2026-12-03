/* /s/:code/test: a guest's test, and what the runner's calls do for it. The page follows the held test: it
   leaves for the result once there is one, says so when the test is over, and goes back to the preview when
   there's nothing to show, such as after a refresh. */
import { useQueryClient } from '@tanstack/react-query'
import { Navigate, useParams } from 'react-router'
import { ApiError } from '../../api/client'
import { checkGuestAnswer, submitGuestTest } from '../../api/guestTests'
import { keepRefusal, refusalOf } from '../../api/sharing'
import { readCode } from '../../components/shareCode'
import { EndedTest } from '../Shared/EndedTest'
import { checkedRun, endedRun, finishedRun, leftRun, useGuestRun, type Ending, type GuestRun } from '../Shared/guestRun'
import { Runner, type TestAdapter } from './Runner'

export function GuestTestPage() {
  const { code = '' } = useParams()
  const [run] = useGuestRun()

  if (!run || run.code !== readCode(code)) return <Navigate to={`/s/${code}`} replace />
  // Back from the result goes to what came before the test.
  if (run.stage === 'finished') return <Navigate to={`/s/${run.code}/result`} replace />
  if (run.stage === 'ended') return <EndedTest code={run.code} why={run.why} />
  return <Running key={run.guestTestId} run={run} />
}

/** What a failed call says about the test being over, if that's what it means. */
function endingOf(error: unknown): Ending | null {
  if (error instanceof ApiError && error.code === 'guest_test_not_found') return { kind: 'expired' }
  return refusalOf(error)
}

function Running({ run }: { run: GuestRun & { stage: 'running' } }) {
  const client = useQueryClient()
  const [, setRun] = useGuestRun()
  const { code, guestTestId } = run

  /** Changes the page to say the test is over, if the failure means that. */
  function ended(error: unknown) {
    const why = endingOf(error)
    if (!why) return false
    if (why.kind !== 'expired') keepRefusal(client, code, why)
    setRun((held) => endedRun(held, guestTestId, why))
    return true
  }

  const adapter: TestAdapter = {
    async check(answer) {
      try {
        const check = await checkGuestAnswer(code, guestTestId, answer)
        setRun((held) => checkedRun(held, guestTestId, check))
        return check
      } catch (error) {
        if (ended(error)) return null
        throw error
      }
    },

    async submit(answers, timedOut) {
      try {
        const result = await submitGuestTest(code, guestTestId, answers, timedOut)
        setRun((held) => finishedRun(held, guestTestId, result))
      } catch (error) {
        if (!ended(error)) throw error
      }
    },

    // Nothing to tell the server: its copy runs out by itself (Gab, 2026-12-03). With the test forgotten, the
    // page goes back to the preview.
    async leave() {
      setRun((held) => leftRun(held, guestTestId))
    },
  }

  return <Runner test={run.test} loadedAt={run.loadedAt} adapter={adapter} />
}
