import { useEffect, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { purgeLegacyStoredSession } from '@/features/auth/model/session-store';

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  }));

  // The pre-migration auth client persisted bearer tokens in localStorage.
  // Drop that key so a stale credential can never be silently restored.
  useEffect(() => {
    purgeLegacyStoredSession();
  }, []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
