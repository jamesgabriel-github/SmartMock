/* What the pages under /s/:code have in common: reading the code in the address, asking what it opens, and
   saying so when it opens nothing. */
import type { ReactNode } from 'react'
import { Navigate, useLocation, useParams } from 'react-router'
import { errorCode } from '../../api/errorText'
import { useMe } from '../../api/session'
import { useShared, type SharedPreview } from '../../api/sharing'
import { Crumb } from '../../components/Crumb'
import { LoadError } from '../../components/LoadError'
import { readCode } from '../../components/shareCode'
import { useT } from '../../i18n/languageContext'
import { RefusedCode } from './RefusedCode'

type SharedCodeProps = {
  /** The page, once the code has opened a bank. */
  children: (preview: SharedPreview) => ReactNode
}

export function SharedCode({ children }: SharedCodeProps) {
  const { code = '' } = useParams()
  const { pathname, search } = useLocation()
  const read = readCode(code)

  // It can't be a code, so there's nothing to ask the server.
  if (read === null) return <RefusedCode refusal={{ kind: 'dead' }} />
  // Addresses carry the plain 8 characters, however they were typed.
  if (read !== code) {
    return <Navigate to={{ pathname: pathname.replace(/^\/s\/[^/]+/i, `/s/${read}`), search }} replace />
  }
  return (
    <Asked key={read} code={read}>
      {children}
    </Asked>
  )
}

function Asked({ code, children }: SharedCodeProps & { code: string }) {
  const t = useT()
  const guest = !useMe().data
  const shared = useShared(code)

  if (!shared.data) {
    return shared.isError ? (
      <div className="grid gap-[22px]">
        {!guest && <Crumb to="/banks">{t('bank.crumb')}</Crumb>}
        <LoadError code={errorCode(shared.error)} onRetry={() => void shared.refetch()} />
      </div>
    ) : null
  }
  if (shared.data.kind !== 'open') return <RefusedCode refusal={shared.data} />
  return children(shared.data.preview)
}
