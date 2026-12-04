/* The whole app against a pretend API. */
import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { vi } from 'vitest'
import App from '../App'
import { createQueryClient, type Me } from '../api/session'
import { routes } from '../routing/routes'
import { bankReply, type BankStore } from './banks'
import { aProgress } from './progress'
import { aPage } from './results'

export const ana: Me = {
  id: '3f0c8e8a-0000-0000-0000-000000000001',
  displayName: 'Ana Reyes',
  firstName: 'Ana',
  email: 'ana@example.com',
  age: 18,
  language: 'en',
  importLimits: { maxPhotos: 10, maxOcrPages: 10, maxPhotoMb: 10 },
}

/** Home's heading, which changes with the time of day. */
export const homeHeading = /^Magandang (umaga|hapon|gabi), Ana\.$/

type Reply = { status: number; body?: unknown; headers?: Record<string, string> }

export type Call = { method: string; path: string; headers: Record<string, string>; body: unknown }

export const problem = (status: number, code?: string, errors?: Record<string, string[]>): Reply => ({
  status,
  body: { status, code, errors },
})

/** Replaces fetch. Signing in and out changes what GET /api/me answers, and the language, banks and
    questions are remembered, as the real API does. */
export function fakeApi({
  signedIn = false,
  language = 'en' as Me['language'],
  replies = {} as Record<string, Reply>,
  banks = [] as BankStore['banks'],
  questions = [] as BankStore['questions'],
  shares = {} as BankStore['shares'],
} = {}) {
  // Copies, so a test that renames a bank doesn’t rename it for the next one.
  const store: BankStore = {
    banks: banks.map((b) => ({ ...b })),
    questions: questions.map((q) => ({ ...q })),
    shares: { ...shares },
  }
  const api = { signedIn, language, replies, store, calls: [] as Call[] }
  const me = (): Me => ({ ...ana, language: api.language })
  let token = 0

  vi.stubGlobal('fetch', async (path: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET'
    const body = typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : (init.body ?? undefined)
    api.calls.push({ method, path, headers: (init.headers ?? {}) as Record<string, string>, body })

    const key = `${method} ${path}`
    let reply = api.replies[key]
    if (!reply) {
      if (key === 'GET /api/auth/antiforgery') {
        document.cookie = `XSRF-TOKEN=token-${++token}; path=/`
        reply = { status: 204 }
      } else if (key === 'GET /api/me') {
        reply = api.signedIn ? { status: 200, body: me() } : { status: 401 }
      } else if (key === 'POST /api/auth/login' || key === 'POST /api/auth/register') {
        api.signedIn = true
        reply = { status: 200, body: me() }
      } else if (key === 'POST /api/auth/logout') {
        api.signedIn = false
        reply = { status: 204 }
      } else if (key === 'GET /api/me/preferences' && api.signedIn) {
        reply = { status: 200, body: { language: api.language } }
      } else if (key === 'PUT /api/me/preferences' && api.signedIn) {
        api.language = (body as { language: Me['language'] }).language
        reply = { status: 200, body: { language: api.language } }
      } else if (key === 'GET /api/me/progress' && api.signedIn) {
        reply = { status: 200, body: aProgress() }
      } else if (key === 'GET /api/attempts' && api.signedIn) {
        // No tests taken yet.
        reply = aPage([])
      } else {
        reply = (api.signedIn ? bankReply(store, method, path, body) : null) ?? problem(404, 'not_found')
      }
    }

    const content = reply.body === undefined ? null : JSON.stringify(reply.body)
    return new Response(content, { status: reply.status, headers: reply.headers })
  })

  return api
}

export function renderApp(path: string, state?: unknown) {
  const client = createQueryClient()
  const url = new URL(path, 'http://localhost')
  const router = createMemoryRouter(routes, {
    initialEntries: [{ pathname: url.pathname, search: url.search, state }],
  })
  const user = userEvent.setup()
  render(<App client={client} appRouter={router} />)
  return { user, router, client }
}
