import { create } from 'zustand';
import { readSessionJson, removeSessionJson, writeSessionJson } from '@/shared/storage/session-storage';
import type { AdminIdentity, AdminSession } from './admin-types';

/**
 * `checking` means an admin login response was accepted but `/admin/auth/me`
 * has not verified it yet. Only `authenticated` may render protected admin UI.
 */
export type AdminAuthStatus = 'unauthenticated' | 'checking' | 'authenticated' | 'verification-error';

export type AdminSessionState = {
  status: AdminAuthStatus;
  token: string | null;
  admin: AdminIdentity | null;
  expiresAt: number | null;
  verificationError: string | null;
  beginVerification: (session: AdminSession) => void;
  markAuthenticated: (admin: AdminIdentity) => void;
  markVerificationFailed: (message: string) => void;
  clearSession: () => void;
};

let resolveAdminSettled: (() => void) | null = null;
let adminSettled: Promise<void> = Promise.resolve();

function startAdminVerificationWait(): void {
  if (!resolveAdminSettled) {
    adminSettled = new Promise<void>((resolve) => {
      resolveAdminSettled = resolve;
    });
  }
}

function finishAdminVerificationWait(): void {
  const resolve = resolveAdminSettled;
  resolveAdminSettled = null;
  adminSettled = Promise.resolve();
  resolve?.();
}

export function waitForAdminSessionSettled(): Promise<void> {
  return adminSettled;
}

export const initialAdminSessionState = {
  status: 'unauthenticated' as AdminAuthStatus,
  token: null,
  admin: null,
  expiresAt: null,
  verificationError: null,
};

/**
 * Isolated admin session store. The live credential is mirrored into
 * tab-scoped `sessionStorage` so a refresh can re-verify it, never into
 * `localStorage`, and it stays completely independent from the ordinary user
 * session.
 */
export const useAdminSessionStore = create<AdminSessionState>((set) => ({
  ...initialAdminSessionState,
  beginVerification: (session) => {
    startAdminVerificationWait();
    persistAdminSession(session);
    set({
      status: 'checking',
      token: session.token,
      admin: session.admin,
      expiresAt: session.expiresAt,
      verificationError: null,
    });
  },
  markAuthenticated: (admin) => {
    const { token, expiresAt } = useAdminSessionStore.getState();
    if (token && expiresAt !== null) persistAdminSession({ token, expiresAt, admin });
    set({ status: 'authenticated', admin, verificationError: null });
    finishAdminVerificationWait();
  },
  markVerificationFailed: (message) => {
    set({ status: 'verification-error', verificationError: message });
    finishAdminVerificationWait();
  },
  clearSession: () => {
    removeSessionJson(ADMIN_SESSION_STORAGE_KEY);
    set({ ...initialAdminSessionState });
    finishAdminVerificationWait();
  },
}));

/** Tab-scoped key holding the admin session that survives a refresh. */
export const ADMIN_SESSION_STORAGE_KEY = 'serpent-snap.admin.session';

function persistAdminSession(session: AdminSession): void {
  writeSessionJson(ADMIN_SESSION_STORAGE_KEY, session);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function parseStoredAdminSession(value: unknown): AdminSession | null {
  if (typeof value !== 'object' || value === null) return null;
  const stored = value as Record<string, unknown>;
  const admin = stored.admin as Record<string, unknown> | null | undefined;
  if (
    typeof stored.token !== 'string' || !stored.token ||
    !isFiniteNumber(stored.expiresAt) ||
    typeof admin !== 'object' || admin === null ||
    !isFiniteNumber(admin.id) ||
    typeof admin.email !== 'string' || !admin.email ||
    admin.role !== 'admin'
  ) {
    return null;
  }
  return {
    token: stored.token,
    expiresAt: stored.expiresAt,
    admin: { id: admin.id, email: admin.email, role: 'admin' },
  };
}

/**
 * Puts a stored admin session back into `checking` so admin route guards wait
 * for `/admin/auth/me` instead of redirecting to the admin sign-in page. Must
 * run before the router first renders.
 */
export function restoreAdminSessionFromStorage(): boolean {
  const stored = parseStoredAdminSession(readSessionJson(ADMIN_SESSION_STORAGE_KEY));
  if (!stored) {
    removeSessionJson(ADMIN_SESSION_STORAGE_KEY);
    return false;
  }
  if (stored.expiresAt * 1000 <= Date.now()) {
    removeSessionJson(ADMIN_SESSION_STORAGE_KEY);
    return false;
  }
  useAdminSessionStore.getState().beginVerification(stored);
  return true;
}
