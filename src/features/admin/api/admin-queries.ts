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
  type AdminAccount,
  type AdminAccountCreateInput,
  type AdminAccountUpdateInput,
  type AdminAccountsQuery,
  type AdminAccountsResult,
  type AdminIdentity,
  type AdminLoginInput,
  type AdminSession,
  type AdminSpeciesSlot,
  type AdminUser,
  type AdminUserCreateInput,
  type AdminUsersQuery,
  type AdminUsersResult,
  type AdminUserUpdateInput,
  type PaginatedAdminSpeciesSlots,
  type PreprocessingSelection,
  type SpeciesCardContent,
  type SpeciesListQuery,
} from '../model/admin-types';
import { adminClient } from './admin-client';

export const adminKeys = {
  all: ['admin'] as const,
  me: () => [...adminKeys.all, 'me'] as const,
  adminsAll: () => [...adminKeys.all, 'admins'] as const,
  admins: (query: AdminAccountsQuery = {}) =>
    [
      ...adminKeys.adminsAll(),
      {
        q: query.q?.trim() ?? '',
        sort: query.sort ?? 'id',
        order: query.order ?? 'asc',
        page: query.page ?? 1,
        perPage: query.perPage ?? 10,
      },
    ] as const,
  usersAll: () => [...adminKeys.all, 'users'] as const,
  users: (query: AdminUsersQuery = {}) =>
    [
      ...adminKeys.usersAll(),
      {
        q: query.q?.trim() ?? '',
        provider: query.provider ?? 'all',
        sort: query.sort ?? 'id',
        order: query.order ?? 'asc',
        page: query.page ?? 1,
        perPage: query.perPage ?? 10,
      },
    ] as const,
  modelInsights: () => [...adminKeys.all, 'model-insights'] as const,
  preprocessingOptions: () => [...adminKeys.all, 'preprocessing-options'] as const,
  preprocessingSample: (selection: PreprocessingSelection) =>
    [
      ...adminKeys.all,
      'preprocessing-sample',
      { split: selection.split, class: selection.className, index: selection.index },
    ] as const,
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

export function adminModelInsightsQueryOptions(queryClient: QueryClient) {
  return queryOptions({
    queryKey: adminKeys.modelInsights(),
    queryFn: async ({ signal }) => {
      const requestToken = useAdminSessionStore.getState().token;
      try {
        return await adminClient.getModelInsights(requestToken, signal);
      } catch (error) {
        handleAdminAuthFailure(queryClient, error, requestToken);
        throw error;
      }
    },
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useAdminModelInsightsQuery() {
  const queryClient = useQueryClient();
  const authenticated = useAdminSessionStore((state) => state.status === 'authenticated');
  return useQuery({
    ...adminModelInsightsQueryOptions(queryClient),
    enabled: authenticated,
  });
}

export function useAdminPreprocessingOptionsQuery() {
  const queryClient = useQueryClient();
  const authenticated = useAdminSessionStore((state) => state.status === 'authenticated');
  return useQuery({
    queryKey: adminKeys.preprocessingOptions(),
    queryFn: async ({ signal }) => {
      const requestToken = useAdminSessionStore.getState().token;
      try {
        return await adminClient.getPreprocessingOptions(requestToken, signal);
      } catch (error) {
        handleAdminAuthFailure(queryClient, error, requestToken);
        throw error;
      }
    },
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    enabled: authenticated,
  });
}

export function useAdminPreprocessingSampleQuery(selection: PreprocessingSelection | null) {
  const queryClient = useQueryClient();
  const authenticated = useAdminSessionStore((state) => state.status === 'authenticated');
  return useQuery({
    queryKey: selection
      ? adminKeys.preprocessingSample(selection)
      : ([...adminKeys.all, 'preprocessing-sample', 'idle'] as const),
    queryFn: async ({ signal }) => {
      if (!selection) {
        throw new AdminError('invalid_response', 'No preprocessing sample selected.');
      }
      const requestToken = useAdminSessionStore.getState().token;
      try {
        return await adminClient.getPreprocessingSample(requestToken, selection, signal);
      } catch (error) {
        handleAdminAuthFailure(queryClient, error, requestToken);
        throw error;
      }
    },
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
    retry: false,
    refetchOnWindowFocus: false,
    enabled: authenticated && selection !== null,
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

let adminRestoreInFlight: Promise<void> | null = null;

/**
 * Finishes the admin sign-in restored from tab storage after a reload.
 * `/admin/auth/me` must confirm the credential before admin routes render.
 */
export function resumeStoredAdminSession(queryClient: QueryClient): Promise<void> {
  if (useAdminSessionStore.getState().status !== 'checking') return Promise.resolve();
  if (!adminRestoreInFlight) {
    adminRestoreInFlight = queryClient
      .fetchQuery({ ...adminMeQueryOptions(), staleTime: 0 })
      .then((admin) => {
        if (useAdminSessionStore.getState().status === 'checking') {
          useAdminSessionStore.getState().markAuthenticated(admin);
        }
      })
      .catch((error: unknown) => {
        const adminError = toAdminError(error);
        if (useAdminSessionStore.getState().status !== 'checking') return;
        dropAdminQueries(queryClient);
        if (
          adminError.status === 401 ||
          adminError.status === 403 ||
          adminError.code === 'invalid_response'
        ) {
          useAdminSessionStore.getState().clearSession();
        } else {
          useAdminSessionStore.getState().markVerificationFailed(adminError.message);
        }
      })
      .finally(() => {
        adminRestoreInFlight = null;
      });
  }
  return adminRestoreInFlight;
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

export function adminAccountsQueryOptions(
  queryClient: QueryClient,
  query: AdminAccountsQuery = {},
) {
  return queryOptions({
    queryKey: adminKeys.admins(query),
    queryFn: async ({ signal }) => {
      const requestToken = useAdminSessionStore.getState().token;
      try {
        return await adminClient.getAdmins(requestToken, query, signal);
      } catch (error) {
        handleAdminAuthFailure(queryClient, error, requestToken);
        throw error;
      }
    },
    staleTime: 15_000,
    placeholderData: keepPreviousData,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useAdminAccountsQuery(query: AdminAccountsQuery = {}) {
  const queryClient = useQueryClient();
  const authenticated = useAdminSessionStore((state) => state.status === 'authenticated');
  return useQuery({
    ...adminAccountsQueryOptions(queryClient, query),
    enabled: authenticated,
  });
}

export function useCreateAdminAccountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['admin', 'admins', 'create'],
    mutationFn: async (input: AdminAccountCreateInput) => {
      const requestToken = useAdminSessionStore.getState().token;
      try {
        return await adminClient.createAdmin(requestToken, input);
      } catch (error) {
        handleAdminAuthFailure(queryClient, error, requestToken);
        throw error;
      }
    },
    onSuccess: (created: AdminAccount) => {
      queryClient.setQueriesData<AdminAccountsResult>(
        { queryKey: adminKeys.adminsAll() },
        (prev) =>
          prev
            ? { ...prev, admins: [...prev.admins, created], total: prev.total + 1 }
            : prev,
      );
      void queryClient.invalidateQueries({ queryKey: adminKeys.adminsAll() });
    },
  });
}

export function useUpdateAdminAccountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['admin', 'admins', 'update'],
    mutationFn: async ({
      adminId,
      changes,
    }: {
      adminId: number;
      changes: AdminAccountUpdateInput;
    }) => {
      const requestToken = useAdminSessionStore.getState().token;
      try {
        return await adminClient.updateAdmin(requestToken, adminId, changes);
      } catch (error) {
        handleAdminAuthFailure(queryClient, error, requestToken);
        throw error;
      }
    },
    onSuccess: (updated: AdminAccount) => {
      queryClient.setQueriesData<AdminAccountsResult>(
        { queryKey: adminKeys.adminsAll() },
        (prev) =>
          prev
            ? {
                ...prev,
                admins: prev.admins.map((account) =>
                  account.id === updated.id ? updated : account,
                ),
              }
            : prev,
      );
      void queryClient.invalidateQueries({ queryKey: adminKeys.adminsAll() });
    },
  });
}

export function useDeleteAdminAccountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['admin', 'admins', 'delete'],
    mutationFn: async (adminId: number) => {
      const requestToken = useAdminSessionStore.getState().token;
      try {
        await adminClient.deleteAdmin(requestToken, adminId);
        return adminId;
      } catch (error) {
        handleAdminAuthFailure(queryClient, error, requestToken);
        throw error;
      }
    },
    onSuccess: (removedId: number) => {
      queryClient.setQueriesData<AdminAccountsResult>(
        { queryKey: adminKeys.adminsAll() },
        (prev) =>
          prev
            ? {
                ...prev,
                admins: prev.admins.filter((account) => account.id !== removedId),
                total: Math.max(0, prev.total - 1),
              }
            : prev,
      );
      void queryClient.invalidateQueries({ queryKey: adminKeys.adminsAll() });
    },
  });
}

export function adminUsersQueryOptions(
  queryClient: QueryClient,
  query: AdminUsersQuery = {},
) {
  return queryOptions({
    queryKey: adminKeys.users(query),
    queryFn: async ({ signal }) => {
      const requestToken = useAdminSessionStore.getState().token;
      try {
        return await adminClient.getUsers(requestToken, query, signal);
      } catch (error) {
        handleAdminAuthFailure(queryClient, error, requestToken);
        throw error;
      }
    },
    staleTime: 15_000,
    placeholderData: keepPreviousData,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useAdminUsersQuery(query: AdminUsersQuery = {}) {
  const queryClient = useQueryClient();
  const authenticated = useAdminSessionStore((state) => state.status === 'authenticated');
  return useQuery({
    ...adminUsersQueryOptions(queryClient, query),
    enabled: authenticated,
  });
}

export function useCreateAdminUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['admin', 'users', 'create'],
    mutationFn: async (input: AdminUserCreateInput) => {
      const requestToken = useAdminSessionStore.getState().token;
      try {
        return await adminClient.createUser(requestToken, input);
      } catch (error) {
        handleAdminAuthFailure(queryClient, error, requestToken);
        throw error;
      }
    },
    onSuccess: (created: AdminUser) => {
      queryClient.setQueriesData<AdminUsersResult>(
        { queryKey: adminKeys.usersAll() },
        (prev) =>
          prev ? { ...prev, users: [...prev.users, created], total: prev.total + 1 } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: adminKeys.usersAll() });
    },
  });
}

export function useUpdateAdminUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['admin', 'users', 'update'],
    mutationFn: async ({
      userId,
      changes,
    }: {
      userId: number;
      changes: AdminUserUpdateInput;
    }) => {
      const requestToken = useAdminSessionStore.getState().token;
      try {
        return await adminClient.updateUser(requestToken, userId, changes);
      } catch (error) {
        handleAdminAuthFailure(queryClient, error, requestToken);
        throw error;
      }
    },
    onSuccess: (updated: AdminUser) => {
      queryClient.setQueriesData<AdminUsersResult>(
        { queryKey: adminKeys.usersAll() },
        (prev) =>
          prev
            ? {
                ...prev,
                users: prev.users.map((user) => (user.id === updated.id ? updated : user)),
              }
            : prev,
      );
      void queryClient.invalidateQueries({ queryKey: adminKeys.usersAll() });
    },
  });
}

export function useDeleteAdminUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['admin', 'users', 'delete'],
    mutationFn: async (userId: number) => {
      const requestToken = useAdminSessionStore.getState().token;
      try {
        await adminClient.deleteUser(requestToken, userId);
        return userId;
      } catch (error) {
        handleAdminAuthFailure(queryClient, error, requestToken);
        throw error;
      }
    },
    onSuccess: (removedId: number) => {
      queryClient.setQueriesData<AdminUsersResult>(
        { queryKey: adminKeys.usersAll() },
        (prev) =>
          prev
            ? {
                ...prev,
                users: prev.users.filter((user) => user.id !== removedId),
                total: Math.max(0, prev.total - 1),
              }
            : prev,
      );
      void queryClient.invalidateQueries({ queryKey: adminKeys.usersAll() });
      // Removing a user can also remove their admin membership.
      void queryClient.invalidateQueries({ queryKey: adminKeys.adminsAll() });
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
