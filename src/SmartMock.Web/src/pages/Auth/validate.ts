/* The same checks as the server, so mistakes show without a round trip. The server decides. */
import { MIN_AGE } from '../../api/errorText'
import type { MessageKey } from '../../i18n/t'

export type AuthMode = 'login' | 'signup'

export const authTitle: Record<AuthMode, MessageKey> = { login: 'auth.welcomeBack', signup: 'auth.makeAccount' }

export type AuthDraft = {
  displayName: string
  email: string
  password: string
  birthdate: string
  keepLoggedIn: boolean
}

export const emptyDraft: AuthDraft = {
  displayName: '',
  email: '',
  password: '',
  birthdate: '',
  keepLoggedIn: false,
}

/** The sign-up and log in fields, in the order they're checked. */
export const fieldOrder = ['displayName', 'email', 'password', 'birthdate'] as const

/** Today in Philippine time, as yyyy-MM-dd. */
export function manilaToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(now)
}

/** Whole years. Someone born on 29 February has their birthday on 28 February in other years, as on the server. */
export function ageOn(birthdate: string, day: string) {
  const [by, bm, bd] = birthdate.split('-').map(Number)
  const [y, m, d] = day.split('-').map(Number)
  const leapYear = new Date(Date.UTC(y, 1, 29)).getUTCMonth() === 1
  const birthDay = bm === 2 && bd === 29 && !leapYear ? 28 : bd
  const hadBirthday = m > bm || (m === bm && d >= birthDay)
  return y - by - (hadBirthday ? 0 : 1)
}

/** The first problem as an error code, or null when everything looks right. */
export function firstProblem(mode: AuthMode, draft: AuthDraft, today = manilaToday()): string | null {
  const signUp = mode === 'signup'
  const name = draft.displayName.trim()

  if (signUp && !name) return 'name_required'
  if (signUp && name.length > 60) return 'name_too_long'
  if (!/^\S+@\S+\.\S+$/.test(draft.email.trim())) return 'email_invalid'
  if (draft.password.length < 8 || !draft.password.trim()) return 'password_too_short'
  if (!signUp) return null

  if (!draft.birthdate) return 'birthdate_required'
  const age = ageOn(draft.birthdate, today)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.birthdate) || draft.birthdate > today || age > 120) return 'birthdate_invalid'
  if (age < MIN_AGE) return 'too_young'
  return null
}
