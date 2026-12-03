/* /s/:code/result: a guest's result (docs/05 section 5.11). It came back from the submit call and is held in
   React state only, so after a refresh the page goes back to the preview. */
import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { Button } from '../../components/Button'
import { readCode } from '../../components/shareCode'
import { useT } from '../../i18n/languageContext'
import { seenRun, useGuestRun, type GuestRun } from '../Shared/guestRun'
import { ResultView } from './ResultPage'

export function GuestResultPage() {
  const { code = '' } = useParams()
  const [run] = useGuestRun()

  if (run?.stage !== 'finished' || run.code !== readCode(code)) return <Navigate to={`/s/${code}`} replace />
  return <Finished key={run.guestTestId} run={run} />
}

function Finished({ run }: { run: GuestRun & { stage: 'finished' } }) {
  const [, setRun] = useGuestRun()
  const { guestTestId } = run
  // Read once, then marked as seen, so coming back to this result is just opening it.
  const [fresh] = useState(run.fresh)
  useEffect(() => setRun((held) => seenRun(held, guestTestId)), [setRun, guestTestId])

  return <ResultView result={run.result} fresh={fresh} note={<GuestNote />} />
}

function GuestNote() {
  const t = useT()
  const navigate = useNavigate()

  return (
    <div className="flex flex-wrap items-center justify-between gap-3.5 rounded-card bg-accent-soft px-[18px] py-4">
      <p className="min-w-0 flex-[1_1_280px]">
        <b>{t('result.guestTitle')}</b> {t('result.guestText')}
      </p>
      <Button variant="primary" onClick={() => void navigate('/signup')}>
        {t('result.guestSignUp')}
      </Button>
    </div>
  )
}
