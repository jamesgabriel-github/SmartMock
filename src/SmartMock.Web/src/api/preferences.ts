/* The account's preferences. The language the app shows comes from ["me"], so both calls update it there. */
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import type { Language } from '../i18n/t'
import { getJson, putJson } from './client'
import { meKey, type Me } from './session'

export type Preferences = { language: Language }

export const preferencesKey = ['preferences'] as const

const path = '/api/me/preferences'

function showLanguage(client: QueryClient, language: Language) {
  client.setQueryData<Me | null>(meKey, (me) => (me ? { ...me, language } : me))
}

/** Asks the account again, so a change made on another device shows. */
export function usePreferences() {
  const client = useQueryClient()
  return useQuery({
    queryKey: preferencesKey,
    queryFn: async ({ signal }) => {
      const preferences = await getJson<Preferences>(path, signal)
      showLanguage(client, preferences.language)
      return preferences
    },
  })
}

export function useSaveLanguage() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async (language: Language) => {
      // An answer still on its way would put the old language back.
      await client.cancelQueries({ queryKey: preferencesKey })
      return putJson<Preferences>(path, { language })
    },
    onSuccess: async (saved) => {
      await client.cancelQueries({ queryKey: meKey })
      client.setQueryData(preferencesKey, saved)
      showLanguage(client, saved.language)
    },
  })
}
