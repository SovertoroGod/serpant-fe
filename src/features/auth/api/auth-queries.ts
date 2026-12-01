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
import { useEffect } from 'react';
import { useSessionStore } from '../model/session-store';

export const authKeys = {
  all: ['auth'] as const,
  me: () => [...authKeys.all, 'me'] as const,
};

let refreshInFlight: Promise<AuthSession> | null = null;
let restoreInFlight: Promise<void> | null = null;

/**
 * Exchange the stored refresh token for a new pair.
 *
 * Concurrent callers share one request, so parallel 401s never rotate the same
 * refresh token twice. A definitive 401 clears the credential, but only if the
 * session was not replaced while the request was in flight.
 */
export async function refreshSession(): Promise<AuthSession> {
  const attempted = useSessionStore.getState().refreshToken;
  if (!attempted) throw new AuthError('missing_token', 'Sign in to continue.', 401);

  if (!refreshInFlight) {
    refreshInFlight = authClient
      .refresh(attempted)
      .then((session) => {
        if (useSessionStore.getState().refreshToken !== attempted) {
          // A newer sign-in owns the store; never overwrite it with this result.
          throw new AuthError('invalid_token', 'The session changed while it was being refreshed.', 401);
        }
        useSessionStore.getState().applyRefreshedSession(session);
        return session;
      })
      .catch((error: unknown) => {
        const authError = toAuthError(error);
        if (authError.status === 401 && useSessionStore.getState().refreshToken === attempted) {
          useSessionStore.getState().clearSession();
        }
        throw authError;
      })
      .finally(() => {
        refreshInFlight = null;
      });
  }

  return refreshInFlight;
}

/**
 * `/me` is the only source of the signed-in user. An expired access token is
 * retried exactly once after a silent refresh; any other failure propagates.
 */
async function fetchVerifiedUser(signal?: AbortSignal): Promise<AuthUser> {
  try {
    return await authClient.getCurrentUser(useSessionStore.getState().token, signal);
  } catch (error) {
    if (!isAuthError(error) || error.status !== 401) throw error;
    if (!useSessionStore.getState().refreshToken) throw error;
    await refreshSession();
    return authClient.getCurrentUser(useSessionStore.getState().token, signal);
  }
}

export function currentUserQueryOptions() {
  return queryOptions({
    queryKey: authKeys.me(),
    queryFn: ({ signal }) => fetchVerifiedUser(signal),
    staleTime: 5 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

/** Refresh this many seconds before the access token expires. */
export const REFRESH_LEAD_SECONDS = 60;

/**
 * Silently refresh shortly before the access token expires so ordinary API
 * calls rarely observe a 401. Network failures are left for the retry path.
 */
export function useSessionRefresh(): void {
  const status = useSessionStore((state) => state.status);
  const expiresAt = useSessionStore((state) => state.expiresAt);
  const refreshToken = useSessionStore((state) => state.refreshToken);

  useEffect(() => {
    if (status !== 'authenticated' || expiresAt === null || !refreshToken) return;
    const secondsLeft = expiresAt - Date.now() / 1000;
    // Refresh at the halfway point for short-lived tokens, otherwise the lead.
    const lead = Math.min(REFRESH_LEAD_SECONDS, Math.max(1, secondsLeft / 2));
    const delayMs = Math.max(0, secondsLeft - lead) * 1000;
    const timer = setTimeout(() => {
      void refreshSession().catch(() => {
        // A 401 already cleared the session; transport errors retry on demand.
      });
    }, delayMs);
    return () => clearTimeout(timer);
  }, [status, expiresAt, refreshToken]);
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
function isSameSessionUser(session: AuthSession): boolean {
  const state = useSessionStore.getState();
  return state.userId === session.userId && state.email === session.email;
}

export async function establishSession(
  queryClient: QueryClient,
  session: AuthSession,
): Promise<AuthUser> {
  useSessionStore.getState().beginVerification(session);
  try {
    const user = await queryClient.fetchQuery({ ...currentUserQueryOptions(), staleTime: 0 });
    if (!isSameSessionUser(session)) {
      // The session changed (logout or a different sign-in) while /me was in
      // flight. A refresh of the same user legitimately rotated the tokens.
      dropSessionQueries(queryClient);
      throw new AuthError('invalid_token', 'The session changed while it was being verified.', 401);
    }
    useSessionStore.getState().markAuthenticated();
    return user;
  } catch (error) {
    const authError = toAuthError(error);
    const stillCurrent = isSameSessionUser(session);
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

/**
 * Finishes the sign-in that `restoreSessionFromStorage` put back into
 * `checking` after a reload: `/me` (with one silent refresh) must confirm the
 * credential before any protected route renders.
 */
export function resumeStoredSession(queryClient: QueryClient): Promise<void> {
  if (useSessionStore.getState().status !== 'checking') return Promise.resolve();
  if (!restoreInFlight) {
    restoreInFlight = queryClient
      .fetchQuery({ ...currentUserQueryOptions(), staleTime: 0 })
      .then(() => {
        if (useSessionStore.getState().status === 'checking') {
          useSessionStore.getState().markAuthenticated();
        }
      })
      .catch((error: unknown) => {
        const authError = toAuthError(error);
        if (useSessionStore.getState().status !== 'checking') return;
        dropSessionQueries(queryClient);
        if (authError.status === 401 || authError.code === 'invalid_response') {
          useSessionStore.getState().clearSession();
        } else {
          useSessionStore.getState().markVerificationFailed(authError.message);
        }
      })
      .finally(() => {
        restoreInFlight = null;
      });
  }
  return restoreInFlight;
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
    mutationFn: () =>
      authClient.logout(
        useSessionStore.getState().token,
        useSessionStore.getState().refreshToken,
      ),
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
