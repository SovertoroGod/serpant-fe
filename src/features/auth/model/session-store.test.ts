import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LEGACY_SESSION_STORAGE_KEY,
  purgeLegacyStoredSession,
  useSessionStore,
  waitForSessionSettled,
} from './session-store';
import type { AuthSession } from './auth-types';

const session: AuthSession = {
  accessToken: 'access.token',
  refreshToken: 'refresh.token',
  userId: 7,
  email: 'ash@example.com',
  provider: 'local',
  providerId: '',
  accessExpiresAt: 1_800_000_000,
  refreshExpiresAt: 1_802_000_000,
};

beforeEach(() => {
  useSessionStore.getState().clearSession();
  useSessionStore.setState(useSessionStore.getInitialState(), true);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('session lifecycle', () => {
  it('starts signed out with no credential', () => {
    const state = useSessionStore.getState();
    expect(state.status).toBe('unauthenticated');
    expect(state.token).toBeNull();
  });

  it('holds a credential in checking until verification finishes', () => {
    useSessionStore.getState().beginVerification(session);
    expect(useSessionStore.getState()).toMatchObject({
      status: 'checking',
      token: session.accessToken,
      refreshToken: session.refreshToken,
      userId: 7,
      email: 'ash@example.com',
      expiresAt: session.accessExpiresAt,
      refreshExpiresAt: session.refreshExpiresAt,
    });

    useSessionStore.getState().markAuthenticated();
    expect(useSessionStore.getState().status).toBe('authenticated');
  });

  it('keeps the credential but records a verification error on transport failure', () => {
    useSessionStore.getState().beginVerification(session);
    useSessionStore.getState().markVerificationFailed('Could not reach the API.');

    expect(useSessionStore.getState()).toMatchObject({
      status: 'verification-error',
      token: session.accessToken,
      verificationError: 'Could not reach the API.',
    });
  });

  it('swaps credentials without dropping authenticated status', () => {
    useSessionStore.getState().beginVerification(session);
    useSessionStore.getState().markAuthenticated();

    useSessionStore.getState().applyRefreshedSession({
      ...session,
      accessToken: 'new-access.token',
      refreshToken: 'new-refresh.token',
      accessExpiresAt: 1_800_003_600,
      refreshExpiresAt: 1_802_000_000,
    });

    expect(useSessionStore.getState()).toMatchObject({
      status: 'authenticated',
      token: 'new-access.token',
      refreshToken: 'new-refresh.token',
      expiresAt: 1_800_003_600,
    });
  });

  it('clears every credential field on sign-out', () => {
    useSessionStore.getState().beginVerification(session);
    useSessionStore.getState().markAuthenticated();
    useSessionStore.getState().clearSession();

    expect(useSessionStore.getState()).toMatchObject({
      status: 'unauthenticated',
      token: null,
      refreshToken: null,
      userId: null,
      email: null,
      expiresAt: null,
      refreshExpiresAt: null,
      verificationError: null,
    });
  });
});

describe('verification waiting', () => {
  it('resolves immediately when nothing is in flight', async () => {
    await expect(waitForSessionSettled()).resolves.toBeUndefined();
  });

  it('waits until verification reaches a terminal state', async () => {
    useSessionStore.getState().beginVerification(session);
    let settled = false;
    const waiting = waitForSessionSettled().then(() => {
      settled = true;
    });

    await Promise.resolve();
    expect(settled).toBe(false);

    useSessionStore.getState().markAuthenticated();
    await waiting;
    expect(settled).toBe(true);
  });
});

describe('legacy storage cleanup', () => {
  it('removes only the pre-migration session key', () => {
    const removeItem = vi.fn();
    vi.stubGlobal('window', { localStorage: { removeItem } });

    purgeLegacyStoredSession();

    expect(removeItem).toHaveBeenCalledWith(LEGACY_SESSION_STORAGE_KEY);
  });

  it('does not throw when storage is unavailable', () => {
    vi.stubGlobal('window', undefined);
    expect(() => purgeLegacyStoredSession()).not.toThrow();
  });
});
