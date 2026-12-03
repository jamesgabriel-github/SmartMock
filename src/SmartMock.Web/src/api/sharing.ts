/* The owner's side of sharing (docs/06 section 5.5). What's shared comes with the bank: BankDetail.share. */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { bankChanged, type BankShare } from './banks'
import { deleteJson, postJson } from './client'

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
