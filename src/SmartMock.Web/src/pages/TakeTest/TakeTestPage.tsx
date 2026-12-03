/* /test/:attemptId: your own unfinished test, and what the runner's calls do for a signed-in user. */
import { useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate, useParams } from 'react-router'
import { checkAnswer, keepResult, leaveTest, readTest, submitTest, testFinished, useTest, type Test } from '../../api/attempts'
import { ApiError } from '../../api/client'
import { Crumb } from '../../components/Crumb'
import { LoadError } from '../../components/LoadError'
import { useT } from '../../i18n/languageContext'
import { NotFound } from '../NotFound/NotFoundPage'
import { Runner, type TestAdapter } from './Runner'

const hasCode = (error: unknown, code: string) => error instanceof ApiError && error.code === code

const isGone = (error: unknown) => error instanceof ApiError && error.status === 404

const resultPath = (attemptId: number) => `/results/${attemptId}`

export function TakeTestPage() {
  const { attemptId = '' } = useParams()
  if (!/^\d+$/.test(attemptId)) return <NotFound signedIn />
  return <TakeTest key={attemptId} attemptId={Number(attemptId)} />
}

function TakeTest({ attemptId }: { attemptId: number }) {
  const t = useT()
  const test = useTest(attemptId)

  if (isGone(test.error)) return <NotFound signedIn />
  if (hasCode(test.error, 'already_finished')) return <Navigate to={resultPath(attemptId)} replace />
  if (!test.data) {
    // The navigation is hidden here, so there's a way out beside Try again.
    return test.isError ? (
      <div className="grid gap-[22px]">
        <Crumb to="/banks">{t('test.crumb')}</Crumb>
        <LoadError onRetry={() => void test.refetch()} />
      </div>
    ) : null
  }
  return (
    <Running attemptId={attemptId} test={test.data} loadedAt={test.dataUpdatedAt} reload={() => void test.refetch()} />
  )
}

type RunningProps = {
  attemptId: number
  test: Test
  loadedAt: number
  /** Asks the server about the test again, which shows what happened to it. */
  reload: () => void
}

function Running({ attemptId, test, loadedAt, reload }: RunningProps) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const { bankId, shareCode } = test
  /** Where Leave goes: the shared bank it was started from, or else your bank. */
  const from = shareCode !== null ? `/s/${shareCode}` : bankId !== null ? `/banks/${bankId}` : '/banks'

  async function showResult() {
    testFinished(client)
    // Back from the result goes to what came before the test.
    await navigate(resultPath(attemptId), { replace: true })
  }

  const adapter: TestAdapter = {
    async check(answer) {
      try {
        return await checkAnswer(attemptId, answer)
      } catch (error) {
        // Checked already, such as when the first reply got lost: show that grade.
        if (hasCode(error, 'already_checked')) {
          const now = await readTest(attemptId)
          const checked = now.items.find((item) => item.position === answer.position)?.check
          // The stored grade counts the run as it stood then; the test's own count is the current one.
          if (checked) return { ...checked, inARow: now.inARow }
        }
        if (hasCode(error, 'already_finished')) await showResult()
        if (isGone(error)) reload()
        throw error
      }
    },

    async submit(answers, timedOut) {
      try {
        keepResult(client, attemptId, await submitTest(attemptId, answers, timedOut))
      } catch (error) {
        if (isGone(error)) reload()
        if (!hasCode(error, 'already_finished')) throw error
      }
      await showResult()
    },

    async leave() {
      try {
        await leaveTest(attemptId)
      } catch (error) {
        if (hasCode(error, 'already_finished')) return showResult()
        // Gone already is as good as left.
        if (!isGone(error)) throw error
      }
      await navigate(from, { replace: true })
    },
  }

  return <Runner test={test} loadedAt={loadedAt} adapter={adapter} />
}
