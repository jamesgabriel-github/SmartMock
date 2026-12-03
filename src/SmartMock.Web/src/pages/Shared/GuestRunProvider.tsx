/* Holds a guest's test above the routes, so it's still there after a look at log in and back. */
import { useState, type ReactNode } from 'react'
import { useMe } from '../../api/session'
import { GuestRunContext, type GuestRun } from './guestRun'

export function GuestRunProvider({ children }: { children: ReactNode }) {
  const held = useState<GuestRun | null>(null)
  const signedIn = !!useMe().data
  const [run, setRun] = held

  // Signing in forgets a guest's test and result: neither is carried over to an account.
  if (signedIn && run) setRun(null)

  return <GuestRunContext.Provider value={held}>{children}</GuestRunContext.Provider>
}
