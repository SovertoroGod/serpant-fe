import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { authClient } from './auth-client';
import {
  AuthError,
  isAuthError,
  type AuthSession,
  type AuthUser,
  type LoginInput,
  type RegisterInput,
} from '../model/auth-types';
import { useSessionStore } from '../model/session-store';

export const authKeys = {
  all: ['auth'] as const,
  me: () => [...authKeys.all, 'me'] as const,
};

/**
 * `/me` is the only source of the signed-in user. The token itself lives in the
 * session store so a 401 here can clear the credential.
 */
export function currentUserQueryOptions() {
  return queryOptions({
    queryKey: authKeys.me(),
    queryFn: ({ signal }) => authClient.getCurrentUser(useSessionStore.getState().token, signal),
    staleTime: 5 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

function toAuthError(error: unknown): AuthError {
  if (isAuthError(error)) return error;
  if (error instanceof Error) return new AuthError('network_error', error.message);
  return new AuthError('network_error', 'The authentication request failed.');
}

function dropSessionQueries(queryClient: QueryClient): void {
  void queryClient.cancelQueries({ queryKey: authKeys.all });
  queryClient.removeQueries({ queryKey: authKeys.all });
}

/**
 * Accepts a session response only after `/me` confirms it. A 401 or a malformed
 * user payload clears the credential; a transport/server failure keeps it and
 * marks `verification-error` so the UI can retry instead of guessing.
 */
export async function establishSession(
  queryClient: QueryClient,
  session: AuthSession,
): Promise<AuthUser> {
  useSessionStore.getState().beginVerification(session);
  try {
    const user = await queryClient.fetchQuery({ ...currentUserQueryOptions(), staleTime: 0 });
    if (useSessionStore.getState().token !== session.token) {
      // The session changed (logout or a newer sign-in) while /me was in flight.
      dropSessionQueries(queryClient);
      throw new AuthError('invalid_token', 'The session changed while it was being verified.', 401);
    }
    useSessionStore.getState().markAuthenticated();
    return user;
  } catch (error) {
    const authError = toAuthError(error);
    const stillCurrent = useSessionStore.getState().token === session.token;
    dropSessionQueries(queryClient);
    if (!stillCurrent) {
      // A newer session owns the store; never clear it from a stale attempt.
    } else if (authError.status === 401 || authError.code === 'invalid_response') {
      useSessionStore.getState().clearSession();
    } else {
      useSessionStore.getState().markVerificationFailed(authError.message);
    }
    throw authError;
  }
}

export async function loginWithPassword(
  queryClient: QueryClient,
  input: LoginInput,
): Promise<AuthUser> {
  const session = await authClient.login(input);
  return establishSession(queryClient, session);
}

export async function registerAccount(
  queryClient: QueryClient,
  input: RegisterInput,
): Promise<AuthUser> {
  const session = await authClient.register(input);
  return establishSession(queryClient, session);
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['auth', 'login'],
    mutationFn: (input: LoginInput) => loginWithPassword(queryClient, input),
  });
}

export function useRegisterMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['auth', 'register'],
    mutationFn: (input: RegisterInput) => registerAccount(queryClient, input),
  });
}

/**
 * Clears the local credential and cached identity even if server revocation
 * fails; `revoked` reports whether the backend confirmed it.
 */
export function useLogoutMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['auth', 'logout'],
    mutationFn: () => authClient.logout(useSessionStore.getState().token),
    onSettled: () => {
      useSessionStore.getState().clearSession();
      dropSessionQueries(queryClient);
    },
  });
}

/** Only an already-verified session may render the cached user. */
export function useCurrentUser() {
  const authenticated = useSessionStore((state) => state.status === 'authenticated');
  return useQuery({ ...currentUserQueryOptions(), enabled: authenticated });
}
