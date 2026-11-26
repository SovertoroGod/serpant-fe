import {
  keepPreviousData,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { publicSpeciesKeys } from '@/features/home/api/species-api';
import type { SpeciesLabel } from '@/features/home/data/species';
import { useAdminSessionStore } from '../model/admin-session-store';
import {
  AdminError,
  isAdminError,
  type AdminIdentity,
  type AdminLoginInput,
  type AdminSession,
  type AdminSpeciesSlot,
  type PaginatedAdminSpeciesSlots,
  type SpeciesCardContent,
  type SpeciesListQuery,
} from '../model/admin-types';
import { adminClient } from './admin-client';

export const adminKeys = {
  all: ['admin'] as const,
  me: () => [...adminKeys.all, 'me'] as const,
  speciesCardsAll: () => [...adminKeys.all, 'species-cards'] as const,
  speciesCards: (query: SpeciesListQuery = {}) =>
    [
      ...adminKeys.speciesCardsAll(),
      {
        q: query.q?.trim() ?? '',
        name: query.name?.trim() ?? '',
        venomous: query.venomous ?? 'all',
        page: query.page ?? 1,
        perPage: query.perPage ?? 6,
      },
    ] as const,
};

function toAdminError(error: unknown): AdminError {
  if (isAdminError(error)) return error;
  if (error instanceof Error) return new AdminError('network_error', error.message);
  return new AdminError('network_error', 'The admin request failed.');
}

export function dropAdminQueries(queryClient: QueryClient): void {
  void queryClient.cancelQueries({ queryKey: adminKeys.all });
  queryClient.removeQueries({ queryKey: adminKeys.all });
}

function handleAdminAuthFailure(queryClient: QueryClient, error: unknown, requestToken: string | null): void {
  if (!isAdminError(error)) return;
  if (error.status !== 401 && error.status !== 403 && error.code !== 'missing_token') return;
  if (useAdminSessionStore.getState().token === requestToken) {
    useAdminSessionStore.getState().clearSession();
    dropAdminQueries(queryClient);
  }
}

export function adminMeQueryOptions() {
  return queryOptions({
    queryKey: adminKeys.me(),
    queryFn: ({ signal }) => adminClient.getMe(useAdminSessionStore.getState().token, signal),
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function adminSpeciesCardsQueryOptions(
  queryClient: QueryClient,
  query: SpeciesListQuery = {},
) {
  return queryOptions({
    queryKey: adminKeys.speciesCards(query),
    queryFn: async ({ signal }) => {
      const requestToken = useAdminSessionStore.getState().token;
      try {
        return await adminClient.getSpeciesCards(requestToken, query, signal);
      } catch (error) {
        handleAdminAuthFailure(queryClient, error, requestToken);
        throw error;
      }
    },
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

/**
 * Verifies `/admin/auth/me` before marking the admin session authenticated.
 * Clears credentials on 401/403/invalid_response; keeps retryable state on
 * network/5xx errors without touching any ordinary user session.
 */
export async function establishAdminSession(
  queryClient: QueryClient,
  session: AdminSession,
): Promise<AdminIdentity> {
  useAdminSessionStore.getState().beginVerification(session);
  try {
    const verifiedAdmin = await queryClient.fetchQuery({ ...adminMeQueryOptions(), staleTime: 0 });
    if (useAdminSessionStore.getState().token !== session.token) {
      dropAdminQueries(queryClient);
      throw new AdminError('invalid_token', 'The admin session changed during verification.', 401);
    }
    useAdminSessionStore.getState().markAuthenticated(verifiedAdmin);
    return verifiedAdmin;
  } catch (error) {
    const adminError = toAdminError(error);
    const stillCurrent = useAdminSessionStore.getState().token === session.token;
    dropAdminQueries(queryClient);
    if (!stillCurrent) {
      // A newer admin session owns the store.
    } else if (
      adminError.status === 401 ||
      adminError.status === 403 ||
      adminError.code === 'invalid_response'
    ) {
      useAdminSessionStore.getState().clearSession();
    } else {
      useAdminSessionStore.getState().markVerificationFailed(adminError.message);
    }
    throw adminError;
  }
}

export function useAdminLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['admin', 'login'],
    mutationFn: async (input: AdminLoginInput) => {
      const session = await adminClient.login(input);
      return establishAdminSession(queryClient, session);
    },
  });
}

export function useAdminLogoutMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['admin', 'logout'],
    mutationFn: async () => {
      const token = useAdminSessionStore.getState().token;
      try {
        await adminClient.logout(token);
      } catch (error) {
        // If server already considers the token invalid/expired/revoked, we can safely clear local state.
        if (isAdminError(error) && (error.status === 401 || error.status === 403)) {
          return;
        }
        throw error;
      }
    },
    onSuccess: () => {
      useAdminSessionStore.getState().clearSession();
      dropAdminQueries(queryClient);
    },
  });
}

export function useAdminSpeciesCardsQuery(query: SpeciesListQuery = {}) {
  const queryClient = useQueryClient();
  const authenticated = useAdminSessionStore((state) => state.status === 'authenticated');
  return useQuery({
    ...adminSpeciesCardsQueryOptions(queryClient, query),
    enabled: authenticated,
  });
}

export function useUpdateSpeciesCardMutation(label: SpeciesLabel) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['admin', 'species-cards', label],
    mutationFn: async (content: SpeciesCardContent) => {
      const requestToken = useAdminSessionStore.getState().token;
      try {
        return await adminClient.updateSpeciesCard(requestToken, label, content);
      } catch (error) {
        handleAdminAuthFailure(queryClient, error, requestToken);
        throw error;
      }
    },
    onSuccess: (updatedSlot: AdminSpeciesSlot) => {
      queryClient.setQueriesData<PaginatedAdminSpeciesSlots>(
        { queryKey: adminKeys.speciesCardsAll() },
        (prev) =>
          prev
            ? {
                ...prev,
                cards: prev.cards.map((slot) =>
                  slot.label === updatedSlot.label ? updatedSlot : slot,
                ),
              }
            : prev,
      );
      void queryClient.invalidateQueries({ queryKey: adminKeys.speciesCardsAll() });
      void queryClient.invalidateQueries({ queryKey: publicSpeciesKeys.all });
    },
  });
}
