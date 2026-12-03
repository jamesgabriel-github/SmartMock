/* A finished test (docs/05 section 5.11). Everything on it comes from the test's own copy of the questions. */
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Navigate, useParams } from 'react-router'
import { forgetJustFinished, useResult, wasJustFinished, type TestResult } from '../../api/attempts'
import { ApiError } from '../../api/client'
import { Confetti } from '../../components/Confetti'
import { Crumb } from '../../components/Crumb'
import { cx } from '../../components/cx'
import { LoadError } from '../../components/LoadError'
import { useT } from '../../i18n/languageContext'
import { NotFound } from '../NotFound/NotFoundPage'
import { Answers } from './Answers'
import { Breakdown } from './Breakdown'
import { ScoreHead } from './ScoreHead'

export function ResultPage() {
  const { attemptId = '' } = useParams()
  if (!/^\d+$/.test(attemptId)) return <NotFound signedIn />
  return <Loaded key={attemptId} attemptId={Number(attemptId)} />
}

function Loaded({ attemptId }: { attemptId: number }) {
  const t = useT()
  const client = useQueryClient()
  const result = useResult(attemptId)
  // Read once, then forgotten, so opening this result again is just opening it.
  const [fresh] = useState(() => wasJustFinished(client, attemptId))
  useEffect(() => forgetJustFinished(client), [client])

  if (result.data) return <Result result={result.data} fresh={fresh} />

  const { error } = result
  if (error instanceof ApiError && error.status === 404) return <NotFound signedIn />
  if (error instanceof ApiError && error.code === 'not_finished') return <Navigate to={`/test/${attemptId}`} replace />
  return result.isError ? (
    <div className="grid gap-[22px]">
      <Crumb to="/results">{t('nav.results')}</Crumb>
      <LoadError onRetry={() => void result.refetch()} />
    </div>
  ) : null
}

/** @param fresh The student has only just finished this test. */
function Result({ result, fresh }: { result: TestResult; fresh: boolean }) {
  return (
    <div className={cx(`hue-${result.hue}`, 'grid grid-cols-[minmax(0,1fr)] gap-[22px]')}>
      {fresh && result.percent >= result.passMark && <Confetti />}
      <Crumb to={result.bankExists && result.bankId !== null ? `/banks/${result.bankId}` : '/results'}>
        <span className="min-w-0 wrap-anywhere">{result.bankName}</span>
      </Crumb>
      <ScoreHead result={result} />
      <Breakdown types={result.byType} />
      <Answers items={result.items} />
    </div>
  )
}
