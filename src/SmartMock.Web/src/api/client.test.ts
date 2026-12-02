import { describe, expect, it, vi } from 'vitest'
import { fakeApi, problem } from '../test/app'
import { ApiError, getJson, postJson, refreshAntiforgery, setUnauthorizedHandler } from './client'

describe('the API client', () => {
  it('sends the antiforgery token with a change, and not with a read', async () => {
    const api = fakeApi()
    await refreshAntiforgery()

    await getJson('/api/me').catch(() => {})
    await postJson('/api/auth/logout')

    const [, read, change] = api.calls
    expect(read.headers['X-XSRF-TOKEN']).toBeUndefined()
    expect(change.headers['X-XSRF-TOKEN']).toBe(document.cookie.split('XSRF-TOKEN=')[1])
  })

  it('turns problem details into an ApiError', async () => {
    fakeApi({ replies: { 'POST /api/auth/register': problem(400, 'validation_failed', { email: ['email_invalid'] }) } })

    const error = await postJson('/api/auth/register', {}).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 400, code: 'validation_failed', errors: { email: ['email_invalid'] } })
  })

  it('reports a 401, but not a wrong password', async () => {
    const signedOut = vi.fn()
    setUnauthorizedHandler(signedOut)
    fakeApi({ replies: { 'POST /api/auth/login': problem(401, 'login_failed') } })

    await postJson('/api/auth/login', {}).catch(() => {})
    expect(signedOut).not.toHaveBeenCalled()

    await getJson('/api/me').catch(() => {})
    expect(signedOut).toHaveBeenCalledOnce()
  })

  it('says something went wrong when the API cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))

    await expect(getJson('/api/me')).rejects.toMatchObject({ status: 0, code: 'server_error' })
  })
})
