import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router'
import { signedOutBy, useMe } from '../api/session'
import { AppShell } from '../components/AppShell/AppShell'
import { GuestShell } from '../components/AppShell/GuestShell'
import { LoadFailed } from '../components/LoadFailed'
import { loginPath, panelClosed, safeNext } from './paths'

export function RequireSignedIn() {
  const me = useMe()

  if (me.data) return <Outlet />
  if (me.isError) return <LoadFailed onRetry={() => void me.refetch()} />
  if (me.isPending) return null
  return <SignedOut />
}

/** Where someone who isn't signed in goes from a page that needs it. */
function SignedOut() {
  const client = useQueryClient()
  const location = useLocation()
  const ended = signedOutBy(client)

  // After Log out, or on a plain first visit, show the start page with the panel closed.
  if (ended === 'loggedOut' || (ended === null && location.pathname === '/')) {
    return <Navigate to="/login" state={panelClosed} replace />
  }
  return <Navigate to={loginPath(location.pathname + location.search)} replace />
}

/** Pages anyone can open: signed-in users get their usual shell, anyone else the guest shell.
    @param focus For taking a test: nothing to navigate with. */
export function SignedInOrGuest({ focus = false }: { focus?: boolean }) {
  const me = useMe()
  const [wasSignedIn, setWasSignedIn] = useState(false)
  if (me.data && !wasSignedIn) setWasSignedIn(true)

  if (me.data) return <AppShell focus={focus} />
  // Only while we don't know who this is. A guest stays on the page, with a test perhaps half done, when
  // asking again fails.
  if (me.data === undefined) return me.isError ? <LoadFailed onRetry={() => void me.refetch()} /> : null
  // Logging out or an expired session leaves as it does anywhere else. Only if it happens here: how the last
  // session ended is remembered long after, and mustn't turn away someone who then types a share code.
  if (wasSignedIn) return <SignedOut />
  return <GuestShell focus={focus} />
}

/** Log in and sign up. Someone already signed in goes on to ?next, or Home. */
export function RequireSignedOut() {
  const me = useMe()
  const [params] = useSearchParams()

  if (me.data) return <Navigate to={safeNext(params.get('next')) ?? '/'} replace />
  if (me.isPending) return null
  return <Outlet />
}
