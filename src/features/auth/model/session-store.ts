import { create } from 'zustand';
import { readSessionJson, removeSessionJson, writeSessionJson } from '@/shared/storage/session-storage';
import type { AuthProvider, AuthSession } from './auth-types';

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
 * The live credential lives here. A copy is mirrored into tab-scoped
 * `sessionStorage` so a page refresh can re-verify the session instead of
 * starting signed out; it is removed on sign-out and never written to
 * `localStorage`.
 */
export const useSessionStore = create<SessionState>((set) => ({
  ...initialSessionState,
  beginVerification: (session) => {
    startVerificationWait();
    persistSession(session);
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
    persistSession(session);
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
    removeSessionJson(SESSION_STORAGE_KEY);
    set({ ...initialSessionState });
    finishVerificationWait();
  },
}));

/** Tab-scoped key holding the session that survives a refresh. */
export const SESSION_STORAGE_KEY = 'serpent-snap.auth.session';

function persistSession(session: AuthSession): void {
  writeSessionJson(SESSION_STORAGE_KEY, session);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Accepts only a fully-formed, unexpired session; anything else is discarded. */
function parseStoredSession(value: unknown): AuthSession | null {
  if (typeof value !== 'object' || value === null) return null;
  const stored = value as Record<string, unknown>;
  if (
    typeof stored.accessToken !== 'string' || !stored.accessToken ||
    typeof stored.refreshToken !== 'string' || !stored.refreshToken ||
    typeof stored.email !== 'string' || !stored.email ||
    typeof stored.provider !== 'string' ||
    typeof stored.providerId !== 'string' ||
    !isFiniteNumber(stored.userId) ||
    !isFiniteNumber(stored.accessExpiresAt) ||
    !isFiniteNumber(stored.refreshExpiresAt)
  ) {
    return null;
  }
  return {
    accessToken: stored.accessToken,
    refreshToken: stored.refreshToken,
    userId: stored.userId,
    email: stored.email,
    provider: stored.provider as AuthProvider,
    providerId: stored.providerId,
    accessExpiresAt: stored.accessExpiresAt,
    refreshExpiresAt: stored.refreshExpiresAt,
  };
}

/**
 * Puts a stored session back into `checking` so route guards wait for `/me`
 * instead of redirecting to sign-in. Must run before the router first renders.
 * Returns whether a session was restored.
 */
export function restoreSessionFromStorage(): boolean {
  const stored = parseStoredSession(readSessionJson(SESSION_STORAGE_KEY));
  if (!stored) {
    removeSessionJson(SESSION_STORAGE_KEY);
    return false;
  }
  if (stored.refreshExpiresAt * 1000 <= Date.now()) {
    removeSessionJson(SESSION_STORAGE_KEY);
    return false;
  }
  useSessionStore.getState().beginVerification(stored);
  return true;
}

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
