/* Sharing (docs/06 section 5.5): the owner's side, whose state comes with the bank (BankDetail.share), and
   what a code opens for someone else. */
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { Test, TestSettings } from './attempts'
import { bankChanged, type BankShare } from './banks'
import { ApiError, deleteJson, getJson, postJson } from './client'
import type { GuestStart } from './guestTests'
import type { Question } from './questions'

/** The server's Sharing:DaysOn is what ends a code; this is only for the words and dates on screen. */
export const SHARE_DAYS = 30

/* Each change reloads the bank even when it fails, so sharing that has ended shows as off.
   Call them with mutateAsync: the button that asked may be gone by the time the answer is in. */
function useShareChange<T>(bankId: number, change: () => Promise<T>) {
  const client = useQueryClient()
  return useMutation({ mutationFn: change, onSettled: () => bankChanged(client, bankId) })
}

const path = (bankId: number) => `/api/banks/${bankId}/share`

export const useTurnOnSharing = (bankId: number) =>
  useShareChange(bankId, () => postJson<BankShare>(path(bankId)))

export const useNewShareCode = (bankId: number) =>
  useShareChange(bankId, () => postJson<BankShare>(`${path(bankId)}/renew`))

/** Keep sharing: the same code, for the full time again from today. */
export const useKeepSharing = (bankId: number) =>
  useShareChange(bankId, () => postJson<BankShare>(`${path(bankId)}/extend`))

export const useTurnOffSharing = (bankId: number) => useShareChange(bankId, () => deleteJson(path(bankId)))

/** A question as the preview shows it: nothing about its answer. */
export type SharedQuestion = {
  position: number
  format: Question['format']
  canBeMultipleChoice: boolean
  itemCount: number | null
  prompt: string
}

export type SharedPreview = {
  /** 8 characters, without the dash. */
  code: string
  name: string
  ownerFirstName: string
  hue: number
  questionCount: number
  counts: Record<Question['format'], number>
  questions: SharedQuestion[]
  isOwner: boolean
  /** Your newest copy of this bank, if you have one. */
  myCopyBankId: number | null
}

/** Why a code opens nothing: it doesn't work, or too many wrong codes have been tried. */
export type Refusal = { kind: 'dead' } | { kind: 'blocked'; minutes: number }

/** What asking about a code found. */
export type Shared = { kind: 'open'; preview: SharedPreview } | Refusal

/** The block the server puts on after too many wrong codes, in case it doesn't say how long is left. */
const BLOCK_SECONDS = 3600

export function refusalOf(error: unknown): Refusal | null {
  if (!(error instanceof ApiError)) return null
  if (error.code === 'share_not_found') return { kind: 'dead' }
  if (error.code !== 'share_tries_used') return null
  return { kind: 'blocked', minutes: Math.max(1, Math.ceil((error.retryAfter ?? BLOCK_SECONDS) / 60)) }
}

const sharedKey = (code: string) => ['shared', code] as const
const sharedPath = (code: string) => `/api/shared/${code}`

async function readShared(code: string, signal: AbortSignal): Promise<Shared> {
  try {
    return { kind: 'open', preview: await getJson<SharedPreview>(sharedPath(code), signal) }
  } catch (error) {
    // An answer like any other, so it's kept and shown rather than tried again.
    const refusal = refusalOf(error)
    if (refusal) return refusal
    throw error
  }
}

/* Asking about a code that doesn't work counts as a wrong code each time (docs/06 section 4.4), so a dead one
   is never asked about again, and a block only when the page is opened again. */
export function useShared(code: string) {
  return useQuery({
    queryKey: sharedKey(code),
    queryFn: ({ signal }) => readShared(code, signal),
    staleTime: (query) => (query.state.data?.kind === 'dead' ? Infinity : 0),
    gcTime: Infinity,
    refetchOnWindowFocus: (query) => query.state.data?.kind !== 'blocked',
    refetchOnReconnect: (query) => query.state.data?.kind !== 'blocked',
  })
}

/** The preview as last read, if the code opened one. */
export function readSharedPreview(client: QueryClient, code: string) {
  const shared = client.getQueryData<Shared>(sharedKey(code))
  return shared?.kind === 'open' ? shared.preview : null
}

/** Keeps what a call found out about a code, so the pages under it say so without asking again. */
export function keepRefusal(client: QueryClient, code: string, refusal: Refusal) {
  client.setQueryData<Shared>(sharedKey(code), refusal)
}

/* A start or a copy that finds the code dead or blocked changes the page to say so, without asking again.
   Any other refusal usually means the bank has changed, so the preview is read again. */
function useCodeChange<TBody, TResult>(code: string, change: (body: TBody) => Promise<TResult>) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: change,
    onError: (error) => {
      const refusal = refusalOf(error)
      if (!refusal) return client.invalidateQueries({ queryKey: sharedKey(code) })
      keepRefusal(client, code, refusal)
    },
  })
}

/** For a signed-in user this starts an ordinary test of their own, and for a guest one that isn't saved. */
export const useStartSharedTest = (code: string) =>
  useCodeChange(code, (settings: TestSettings) =>
    postJson<Test | GuestStart>(`${sharedPath(code)}/tests`, settings),
  )

export function useCopyShared(code: string) {
  const client = useQueryClient()
  return useCodeChange<void, { bankId: number }>(code, async () => {
    const copy = await postJson<{ bankId: number }>(`${sharedPath(code)}/copy`)
    void bankChanged(client)
    return copy
  })
}
