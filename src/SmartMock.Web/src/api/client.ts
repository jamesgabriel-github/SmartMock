/* The one place the app calls fetch. It adds the antiforgery header, turns problem details into an ApiError,
   and reports a 401 so the app can send the user to log in. */

export type FieldErrors = Record<string, string[]>

export class ApiError extends Error {
  /** The HTTP status, or 0 when the API couldn't be reached. */
  readonly status: number
  readonly code: string | null
  readonly errors: FieldErrors
  /** The seconds to wait before trying again, from the Retry-After header. */
  readonly retryAfter: number | null

  constructor(status: number, code: string | null = null, errors: FieldErrors = {}, retryAfter: number | null = null) {
    super(`The API answered ${status}${code ? ` (${code})` : ''}`)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.errors = errors
    this.retryAfter = retryAfter
  }
}

let onUnauthorized: () => void = () => {}

export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

let tokenRequest: Promise<void> | null = null

/** Fetches a new antiforgery token. It's tied to the user, so call this again after logging in or out. */
export function refreshAntiforgery(): Promise<void> {
  const request = send('GET', '/api/auth/antiforgery').then(() => undefined)
  tokenRequest = request
  request.catch(() => {
    // Try again before the next change.
    if (tokenRequest === request) tokenRequest = null
  })
  return request
}

export function getJson<T>(path: string, signal?: AbortSignal) {
  return send('GET', path, undefined, signal) as Promise<T>
}

export function postJson<T = void>(path: string, body?: unknown) {
  return send('POST', path, body) as Promise<T>
}

/** A POST of a form with a file in it. The browser writes the Content-Type, with the form's boundary. */
export function postForm<T = void>(path: string, form: FormData) {
  return send('POST', path, form) as Promise<T>
}

export function putJson<T = void>(path: string, body?: unknown) {
  return send('PUT', path, body) as Promise<T>
}

export function patchJson<T = void>(path: string, body?: unknown) {
  return send('PATCH', path, body) as Promise<T>
}

export function deleteJson(path: string) {
  return send('DELETE', path) as Promise<void>
}

function readCookie(name: string): string | null {
  const cookie = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`))
  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : null
}

/** A Retry-After header in seconds, which is how our API writes it. */
function seconds(header: string | null) {
  const n = header ? Number(header) : NaN
  return Number.isFinite(n) && n >= 0 ? n : null
}

async function send(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<unknown> {
  const headers: Record<string, string> = { Accept: 'application/json' }

  if (method !== 'GET') {
    await (tokenRequest ?? refreshAntiforgery())
    headers['X-XSRF-TOKEN'] = readCookie('XSRF-TOKEN') ?? ''
  }
  const form = body instanceof FormData ? body : null
  if (body !== undefined && !form) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers,
      body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
      signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(0, 'server_error')
  }

  if (!response.ok) {
    const problem = (await response.json().catch(() => null)) as { code?: string; errors?: FieldErrors } | null
    const code = problem?.code ?? null
    if (code === 'antiforgery_failed') tokenRequest = null
    // A wrong password is also a 401, but nobody got signed out.
    if (response.status === 401 && code !== 'login_failed') onUnauthorized()
    throw new ApiError(response.status, code, problem?.errors, seconds(response.headers.get('Retry-After')))
  }

  const text = await response.text()
  return text ? (JSON.parse(text) as unknown) : undefined
}
