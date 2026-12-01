import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SESSION_STORAGE_KEY,
  restoreSessionFromStorage,
  useSessionStore,
} from './session-store';
import {
  ADMIN_SESSION_STORAGE_KEY,
  restoreAdminSessionFromStorage,
  useAdminSessionStore,
} from '@/features/admin/model/admin-session-store';
import type { AuthSession } from './auth-types';

const session: AuthSession = {
  accessToken: 'access.token',
  refreshToken: 'refresh.token',
  userId: 7,
  email: 'ash@example.com',
  provider: 'local',
  providerId: '',
  accessExpiresAt: 1_800_000_000,
  refreshExpiresAt: 4_800_000_000,
};

function fakeSessionStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
    values,
  };
}

let storage: ReturnType<typeof fakeSessionStorage>;

beforeEach(() => {
  useSessionStore.getState().clearSession();
  useAdminSessionStore.getState().clearSession();
  storage = fakeSessionStorage();
  vi.stubGlobal('window', { sessionStorage: storage });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('user session persistence', () => {
  it('mirrors the live credential into session storage and clears it on sign-out', () => {
    useSessionStore.getState().beginVerification(session);
    expect(storage.values.get(SESSION_STORAGE_KEY)).toBeTruthy();

    useSessionStore.getState().clearSession();
    expect(storage.values.has(SESSION_STORAGE_KEY)).toBe(false);
  });

  it('restores a stored session into checking so guards can wait', () => {
    storage.values.set(SESSION_STORAGE_KEY, JSON.stringify(session));
    expect(restoreSessionFromStorage()).toBe(true);
    expect(useSessionStore.getState()).toMatchObject({
      status: 'checking',
      token: 'access.token',
      userId: 7,
    });
  });

  it('drops a session whose refresh deadline passed', () => {
    storage.values.set(
      SESSION_STORAGE_KEY,
      JSON.stringify({ ...session, refreshExpiresAt: 1 }),
    );
    expect(restoreSessionFromStorage()).toBe(false);
    expect(storage.values.has(SESSION_STORAGE_KEY)).toBe(false);
    expect(useSessionStore.getState().status).toBe('unauthenticated');
  });

  it('drops malformed storage', () => {
    storage.values.set(SESSION_STORAGE_KEY, '{"accessToken":"x"}');
    expect(restoreSessionFromStorage()).toBe(false);
    expect(storage.values.has(SESSION_STORAGE_KEY)).toBe(false);
  });
});

describe('admin session persistence', () => {
  const adminSession = {
    token: 'admin.token',
    expiresAt: 4_800_000_000,
    admin: { id: 1, email: 'root@example.com', role: 'admin' as const },
  };

  it('round-trips through storage', () => {
    useAdminSessionStore.getState().beginVerification(adminSession);
    expect(storage.values.has(ADMIN_SESSION_STORAGE_KEY)).toBe(true);

    useAdminSessionStore.getState().clearSession();
    expect(storage.values.has(ADMIN_SESSION_STORAGE_KEY)).toBe(false);

    storage.values.set(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(adminSession));
    expect(restoreAdminSessionFromStorage()).toBe(true);
    expect(useAdminSessionStore.getState()).toMatchObject({
      status: 'checking',
      token: 'admin.token',
    });
  });

  it('drops an expired admin session', () => {
    storage.values.set(
      ADMIN_SESSION_STORAGE_KEY,
      JSON.stringify({ ...adminSession, expiresAt: 1 }),
    );
    expect(restoreAdminSessionFromStorage()).toBe(false);
    expect(useAdminSessionStore.getState().status).toBe('unauthenticated');
  });
});
