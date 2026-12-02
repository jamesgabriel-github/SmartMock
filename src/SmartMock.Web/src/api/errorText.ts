/* English text for the API's error codes (docs/06 section 8). Milestone 3 moves this into i18n/en.ts. */

/** The server's App:MinAge is what enforces it; this is only for the words on screen. */
export const MIN_AGE = 13

const messages: Record<string, string> = {
  not_found: 'We couldn’t find that page.',
  antiforgery_failed: 'Your session expired. Refresh the page and try again.',
  rate_limited: 'Too many tries. Wait a minute and try again.',
  server_error: 'Something went wrong. Try again.',
  email_invalid: 'Enter a valid email address.',
  email_taken: 'An account with this email already exists. Log in instead.',
  password_too_short: 'Use a password with at least 8 characters.',
  name_required: 'Enter your name.',
  name_too_long: 'Use a name under 60 characters.',
  birthdate_required: 'Enter your birthdate.',
  birthdate_invalid: 'Enter a real birthdate.',
  too_young: `You need to be at least ${MIN_AGE} years old to use SmartMock.`,
  login_failed: 'That email and password don’t match.',
  locked_out: 'Too many tries. Wait 5 minutes and try again.',
}

export function errorText(code: string | null): string {
  return (code && messages[code]) || messages.server_error
}
