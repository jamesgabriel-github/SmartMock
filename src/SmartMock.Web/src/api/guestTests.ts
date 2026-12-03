/* A guest's running test (docs/06 sections 4.5 and 5.5). The server keeps it in memory under a random id and has
   no call to read it again, so the browser holds on to it (pages/Shared/guestRun.ts). */
import type { AnswerInput, Check, Test, TestResult } from './attempts'
import { postJson } from './client'

/** What starting a test from a shared bank answers when the server sees nobody signed in. */
export type GuestStart = { guestTestId: string; test: Test }

export const isGuestStart = (answer: Test | GuestStart): answer is GuestStart => 'guestTestId' in answer

const guestPath = (code: string, guestTestId: string) => `/api/shared/${code}/guest-tests/${guestTestId}`

export const checkGuestAnswer = (code: string, guestTestId: string, answer: AnswerInput) =>
  postJson<Check>(`${guestPath(code, guestTestId)}/check`, answer)

export const submitGuestTest = (code: string, guestTestId: string, answers: AnswerInput[], timedOut: boolean) =>
  postJson<TestResult>(`${guestPath(code, guestTestId)}/submit`, { answers, timedOut })
