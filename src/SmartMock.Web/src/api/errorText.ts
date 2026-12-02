/* Turns a failed request into an error code, and the code into text in the app language. */
import { isMessageKey, type Translate, type Vars } from '../i18n/t'
import { ApiError } from './client'

/** The server's App:MinAge is what enforces it; this is only for the words on screen. */
export const MIN_AGE = 13

/** The code to show for a failed request. For field problems, it's the first of these fields that has one. */
export function errorCode(error: unknown, fields: readonly string[] = []): string | null {
  if (!(error instanceof ApiError)) return null
  if (error.code !== 'validation_failed') return error.code
  const field = fields.find((name) => error.errors[name]?.length)
  return field ? error.errors[field][0] : null
}

/** t("errors.<code>"), or "Something went wrong" for a code we don't know. Pass vars for a text with a
    number only the screen knows, such as {max}. */
export function errorText(t: Translate, code: string | null, vars?: Vars): string {
  const key = `errors.${code}`
  return t(isMessageKey(key) ? key : 'errors.server_error', { minAge: MIN_AGE, ...vars })
}
