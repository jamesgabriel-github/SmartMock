import { useQueryClient } from '@tanstack/react-query'
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router'
import { signedOutBy, useMe } from '../api/session'
import { LoadFailed } from '../components/LoadFailed'
import { loginPath, panelClosed, safeNext } from './paths'

export function RequireSignedIn() {
  const me = useMe()
  const client = useQueryClient()
  const location = useLocation()

  if (me.data) return <Outlet />
  if (me.isError) return <LoadFailed onRetry={() => void me.refetch()} />
  if (me.isPending) return null

  const ended = signedOutBy(client)
  // After Log out, or on a plain first visit, show the start page with the panel closed.
  if (ended === 'loggedOut' || (ended === null && location.pathname === '/')) {
    return <Navigate to="/login" state={panelClosed} replace />
  }
  return <Navigate to={loginPath(location.pathname + location.search)} replace />
}

/** Log in and sign up. Someone already signed in goes on to ?next, or Home. */
export function RequireSignedOut() {
  const me = useMe()
  const [params] = useSearchParams()

  if (me.data) return <Navigate to={safeNext(params.get('next')) ?? '/'} replace />
  if (me.isPending) return null
  return <Outlet />
}
