import { create } from 'zustand';
import type { AuthSession } from './auth-types';

/**
 * `checking` means a session response was accepted but `/me` has not verified
 * it yet. Only `authenticated` may render protected content.
 */
export type AuthStatus = 'unauthenticated' | 'checking' | 'authenticated' | 'verification-error';

export type SessionState = {
  status: AuthStatus;
  /** The short-lived access credential. Sent as `Authorization: Bearer`. */
  token: string | null;
  /** Single-use refresh credential; exchanged for a fresh pair. */
  refreshToken: string | null;
  userId: number | null;
  email: string | null;
  /** Access-token expiry in Unix seconds. Never used as an authorization decision. */
  expiresAt: number | null;
  /** Absolute refresh-family expiry in Unix seconds. */
  refreshExpiresAt: number | null;
  verificationError: string | null;
  beginVerification: (session: AuthSession) => void;
  /** Swaps credentials after a refresh without dropping authenticated status. */
  applyRefreshedSession: (session: AuthSession) => void;
  markAuthenticated: () => void;
  markVerificationFailed: (message: string) => void;
  clearSession: () => void;
};

let resolveSettled: (() => void) | null = null;
let settled: Promise<void> = Promise.resolve();

function startVerificationWait(): void {
  if (!resolveSettled) {
    settled = new Promise<void>((resolve) => {
      resolveSettled = resolve;
    });
  }
}

function finishVerificationWait(): void {
  const resolve = resolveSettled;
  resolveSettled = null;
  settled = Promise.resolve();
  resolve?.();
}

/** Resolves when an in-flight `/me` verification reaches a terminal state. */
export function waitForSessionSettled(): Promise<void> {
  return settled;
}

export const initialSessionState = {
  status: 'unauthenticated' as AuthStatus,
  token: null,
  refreshToken: null,
  userId: null,
  email: null,
  expiresAt: null,
  refreshExpiresAt: null,
  verificationError: null,
};

/**
 * The bearer token lives here and nowhere else: no localStorage, sessionStorage
 * or persisted Zustand. A reload intentionally starts signed out until the
 * backend supports a secure cookie-based session.
 */
export const useSessionStore = create<SessionState>((set) => ({
  ...initialSessionState,
  beginVerification: (session) => {
    startVerificationWait();
    set({
      status: 'checking',
      token: session.accessToken,
      refreshToken: session.refreshToken,
      userId: session.userId,
      email: session.email,
      expiresAt: session.accessExpiresAt,
      refreshExpiresAt: session.refreshExpiresAt,
      verificationError: null,
    });
  },
  markAuthenticated: () => {
    set({ status: 'authenticated', verificationError: null });
    finishVerificationWait();
  },
  applyRefreshedSession: (session) => {
    set({
      token: session.accessToken,
      refreshToken: session.refreshToken,
      userId: session.userId,
      email: session.email,
      expiresAt: session.accessExpiresAt,
      refreshExpiresAt: session.refreshExpiresAt,
    });
  },
  markVerificationFailed: (message) => {
    set({ status: 'verification-error', verificationError: message });
    finishVerificationWait();
  },
  clearSession: () => {
    set({ ...initialSessionState });
    finishVerificationWait();
  },
}));

export function getAuthToken(): string | null {
  return useSessionStore.getState().token;
}

export function getRefreshToken(): string | null {
  return useSessionStore.getState().refreshToken;
}

export const LEGACY_SESSION_STORAGE_KEY = 'serpent-snap.auth.session';

/** Removes the token key written by the pre-migration client. */
export function purgeLegacyStoredSession(): void {
  try {
    window.localStorage.removeItem(LEGACY_SESSION_STORAGE_KEY);
  } catch {
    // Storage can be unavailable (private mode, sandboxed frame); nothing to do.
  }
}
