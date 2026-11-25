import { create } from 'zustand';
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
 * Isolated memory-only admin session store. Never persisted to localStorage or
 * sessionStorage, and completely independent from the ordinary user session.
 */
export const useAdminSessionStore = create<AdminSessionState>((set) => ({
  ...initialAdminSessionState,
  beginVerification: (session) => {
    startAdminVerificationWait();
    set({
      status: 'checking',
      token: session.token,
      admin: session.admin,
      expiresAt: session.expiresAt,
      verificationError: null,
    });
  },
  markAuthenticated: (admin) => {
    set({ status: 'authenticated', admin, verificationError: null });
    finishAdminVerificationWait();
  },
  markVerificationFailed: (message) => {
    set({ status: 'verification-error', verificationError: message });
    finishAdminVerificationWait();
  },
  clearSession: () => {
    set({ ...initialAdminSessionState });
    finishAdminVerificationWait();
  },
}));
