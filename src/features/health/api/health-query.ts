import { queryOptions } from '@tanstack/react-query';
import { checkHealth } from '@/api';

export function healthQueryOptions(baseUrl: string) {
  return queryOptions({
    queryKey: ['health', baseUrl],
    queryFn: ({ signal }) => checkHealth(baseUrl, { signal }),
    staleTime: 30_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
