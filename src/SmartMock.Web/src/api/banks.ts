/* Banks (docs/06 section 5.2). The list is under ["banks"], one bank under ["bank", id]. */
import { queryOptions, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { deleteJson, getJson, patchJson, postJson } from './client'

export type BankSummary = {
  id: number
  name: string
  /** The bank's highlighter, 0 to 4. */
  hue: number
  readyCount: number
  draftCount: number
  bestPercent: number | null
  isShared: boolean
  copiedFrom: { ownerName: string } | null
  createdAt: string
}

export type BankShare = { code: string; url: string; since: string; expiresAt: string; copiesCount: number }

export type BankDetail = BankSummary & { share: BankShare | null }

export const banksKey = ['banks'] as const
export const bankKey = (id: number) => ['bank', id] as const
export const questionsKey = (bankId: number) => ['questions', bankId] as const
const progressKey = ['progress'] as const

/** Reloads whatever shows a bank's name or counts, after a change to it. */
export function bankChanged(client: QueryClient, id?: number) {
  return Promise.all([
    client.invalidateQueries({ queryKey: banksKey }),
    client.invalidateQueries({ queryKey: progressKey }),
    ...(id === undefined
      ? []
      : [
          client.invalidateQueries({ queryKey: bankKey(id) }),
          client.invalidateQueries({ queryKey: questionsKey(id) }),
        ]),
  ])
}

export const banksQuery = queryOptions({
  queryKey: banksKey,
  queryFn: ({ signal }) => getJson<BankSummary[]>('/api/banks', signal),
})

export function useBanks() {
  return useQuery(banksQuery)
}

/** The drafts waiting in all banks, for the badge on Banks. 0 until the list is in. */
export function useDraftCount() {
  return useBanks().data?.reduce((sum, bank) => sum + bank.draftCount, 0) ?? 0
}

export function useBank(id: number) {
  return useQuery({ queryKey: bankKey(id), queryFn: ({ signal }) => getJson<BankDetail>(`/api/banks/${id}`, signal) })
}

/* The changes below reload even when they fail, so a bank deleted somewhere else drops off the screen.
   Call them with mutateAsync: the card that asked may be gone by the time the answer is in. */

export function useCreateBank() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (name: string) => postJson<BankSummary>('/api/banks', { name }),
    // Not waited for: the new bank opens at once, without its card showing here first.
    onSettled: () => void bankChanged(client),
  })
}

export function useRenameBank(id: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (name: string) => patchJson<BankSummary>(`/api/banks/${id}`, { name }),
    onSettled: () => bankChanged(client, id),
  })
}

export function useDeleteBank(id: number) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => deleteJson(`/api/banks/${id}`),
    onSuccess: () => {
      client.removeQueries({ queryKey: bankKey(id) })
      client.removeQueries({ queryKey: questionsKey(id) })
    },
    onSettled: () => bankChanged(client),
  })
}
