import { useQuery } from '@tanstack/react-query';
import { useSessionStore } from '@/features/auth/model/session-store';
import { fetchPredictionHistory } from './history-client';

export const historyKeys = {
  all: ['prediction-history'] as const,
  list: () => [...historyKeys.all, 'list'] as const,
};

/** Loads only for a verified session; the API enforces ownership too. */
export function usePredictionHistory() {
  const authenticated = useSessionStore((state) => state.status === 'authenticated');

  return useQuery({
    queryKey: historyKeys.list(),
    queryFn: ({ signal }) => fetchPredictionHistory(signal),
    enabled: authenticated,
    staleTime: 30_000,
    retry: false,
  });
}
