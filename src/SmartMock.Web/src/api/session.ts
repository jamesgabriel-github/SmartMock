/* Who is signed in, kept under the ["me"] query. */
import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Language } from '../i18n/t'
import { ApiError, getJson, postJson, refreshAntiforgery, setUnauthorizedHandler } from './client'

/** What the Import a test tab checks before it reads photos and scanned pages. */
export type ImportLimits = { maxPhotos: number; maxOcrPages: number; maxPhotoMb: number }

export type Me = {
  id: string
  displayName: string
  firstName: string
  email: string
  age: number
  language: Language
  importLimits: ImportLimits
}

export type LoginBody = { email: string; password: string; keepLoggedIn: boolean }
export type RegisterBody = { displayName: string; email: string; password: string; birthdate: string }

export const meKey = ['me'] as const

/** How the last session ended, which decides what a signed-out visitor sees next. */
export type SignedOutBy = 'loggedOut' | 'expired'

const endings = new WeakMap<QueryClient, SignedOutBy>()

export function signedOutBy(client: QueryClient): SignedOutBy | null {
  return endings.get(client) ?? null
}

/** Forgets everything loaded for the previous user. */
function forgetUserData(client: QueryClient) {
  client.removeQueries({ predicate: (query) => query.queryKey[0] !== meKey[0] })
}

function startSession(client: QueryClient, me: Me) {
  endings.delete(client)
  forgetUserData(client)
  client.setQueryData(meKey, me)
}

function endSession(client: QueryClient, by: SignedOutBy) {
  endings.set(client, by)
  forgetUserData(client)
  client.setQueryData(meKey, null)
}

/** Asking again won't change a 4xx answer. Anything else gets one more try. */
function retry(failures: number, error: Error) {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false
  return failures < 1
}

/** The server no longer sees anyone signed in. Only news if we thought someone was. */
export function sessionExpired(client: QueryClient) {
  if (client.getQueryData(meKey)) endSession(client, 'expired')
}

export function createQueryClient() {
  const client = new QueryClient({ defaultOptions: { queries: { retry } } })
  setUnauthorizedHandler(() => sessionExpired(client))
  return client
}

/** The signed-in user, or null when signed out. */
export function useMe() {
  return useQuery({
    queryKey: meKey,
    queryFn: async ({ signal }) => {
      try {
        return await getJson<Me>('/api/me', signal)
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null
        throw error
      }
    },
    retry: false,
    staleTime: 60_000,
  })
}

function useSignIn<TBody>(path: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (body: TBody) => {
      const me = await postJson<Me>(path, body)
      // The old token was for a signed-out visitor. If this fails, the next change fetches one.
      await refreshAntiforgery().catch(() => {})
      return me
    },
    onSuccess: (me) => startSession(client, me),
  })
}

export const useLogin = () => useSignIn<LoginBody>('/api/auth/login')

export const useRegister = () => useSignIn<RegisterBody>('/api/auth/register')

export function useLogout() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      try {
        await postJson('/api/auth/logout')
      } catch (error) {
        // Already signed out is as good as logged out.
        if (!(error instanceof ApiError && error.status === 401)) throw error
      }
    },
    onSuccess: () => {
      refreshAntiforgery().catch(() => {})
      endSession(client, 'loggedOut')
    },
  })
}
