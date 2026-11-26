import { useQuery } from '@tanstack/react-query'
import { fetchSiteContent } from '../data/repository'

export const SITE_QUERY_KEY = ['site'] as const

export function useSiteContent() {
  return useQuery({
    queryKey: SITE_QUERY_KEY,
    queryFn: fetchSiteContent,
    staleTime: 60_000,
    // Refresh well before signed image URLs expire.
    refetchInterval: 1000 * 60 * 60 * 3,
    retry: 1,
  })
}
