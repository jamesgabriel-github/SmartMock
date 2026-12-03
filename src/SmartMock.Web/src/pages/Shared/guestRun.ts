/* The one test a guest has going, or the result of it. It lives in React state only, so a refresh forgets it
   (docs/05 section 4). Each change names the test it's for: a reply that comes late for another one, or after
   this one has moved on, changes nothing. */
import { createContext, useContext, type Dispatch, type SetStateAction } from 'react'
import type { Check, Test, TestResult } from '../../api/attempts'
import type { GuestStart } from '../../api/guestTests'
import type { Refusal } from '../../api/sharing'

/** Why a running test is over: the code stopped working or is blocked, or the server no longer has the test. */
export type Ending = Refusal | { kind: 'expired' }

export type GuestRun = { code: string; guestTestId: string } & (
  | {
      stage: 'running'
      test: Test
      /** The Date.now() time it was started, which is what its seconds left count from. */
      loadedAt: number
    }
  | { stage: 'ended'; why: Ending }
  | {
      stage: 'finished'
      result: TestResult
      /** Its result page hasn't been opened yet. */
      fresh: boolean
    }
)

type Held = GuestRun | null

export const GuestRunContext = createContext<[Held, Dispatch<SetStateAction<Held>>] | null>(null)

export function useGuestRun() {
  const held = useContext(GuestRunContext)
  if (!held) throw new Error('useGuestRun needs a GuestRunProvider above it')
  return held
}

export const startedRun = (code: string, { guestTestId, test }: GuestStart): GuestRun => ({
  code,
  guestTestId,
  stage: 'running',
  test,
  loadedAt: Date.now(),
})

const isRunning = (run: Held, guestTestId: string): run is GuestRun & { stage: 'running' } =>
  run?.guestTestId === guestTestId && run.stage === 'running'

/** Keeps a checked answer with the test, so its page can show it again after going back and forward. */
export function checkedRun(run: Held, guestTestId: string, check: Check): Held {
  if (!isRunning(run, guestTestId)) return run
  const items = run.test.items.map((item) => (item.position === check.position ? { ...item, check } : item))
  return { ...run, test: { ...run.test, inARow: check.inARow, items } }
}

export function endedRun(run: Held, guestTestId: string, why: Ending): Held {
  if (!isRunning(run, guestTestId)) return run
  return { code: run.code, guestTestId, stage: 'ended', why }
}

/** A result counts even if another call has said meanwhile that the test is gone. */
export function finishedRun(run: Held, guestTestId: string, result: TestResult): Held {
  if (run?.guestTestId !== guestTestId) return run
  return { code: run.code, guestTestId, stage: 'finished', result, fresh: true }
}

export function seenRun(run: Held, guestTestId: string): Held {
  if (run?.guestTestId !== guestTestId || run.stage !== 'finished' || !run.fresh) return run
  return { ...run, fresh: false }
}

export const leftRun = (run: Held, guestTestId: string): Held => (run?.guestTestId === guestTestId ? null : run)
