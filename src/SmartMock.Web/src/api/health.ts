import { useQuery } from '@tanstack/react-query'
import { getJson } from './client'

export type Health = { status: string }

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => getJson<Health>('/api/health', signal),
    retry: false,
  })
}
