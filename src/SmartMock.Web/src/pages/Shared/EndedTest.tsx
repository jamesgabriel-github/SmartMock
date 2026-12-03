/* A guest's test that's over before it was finished (docs/05 section 5.10). */
import { useNavigate } from 'react-router'
import { Button } from '../../components/Button'
import { useT } from '../../i18n/languageContext'
import { BackToStart } from './BackToStart'
import { CodeNotice } from './CodeNotice'
import type { Ending } from './guestRun'
import { RefusedCode } from './RefusedCode'

export function EndedTest({ code, why }: { code: string; why: Ending }) {
  const t = useT()
  const navigate = useNavigate()

  // Too many wrong codes, with this test already gone: the same page as anywhere a code is refused.
  if (why.kind === 'blocked') return <RefusedCode refusal={why} />

  // The code stopped working, so only the start page is left. Otherwise the test just ran out, and the bank is
  // still there to start again from.
  const dead = why.kind === 'dead'
  return (
    <CodeNotice
      title={t('guest.endedTitle')}
      text={t(dead ? 'shared.deadText' : 'guest.endedText')}
      action={
        dead ? (
          <BackToStart />
        ) : (
          <Button onClick={() => void navigate(`/s/${code}`, { replace: true })}>{t('result.backToShared')}</Button>
        )
      }
    />
  )
}
