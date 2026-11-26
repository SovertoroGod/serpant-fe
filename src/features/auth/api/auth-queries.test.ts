import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { useSessionStore } from '../model/session-store';

const baseUrl = 'http://127.0.0.1:5000';

// Pin the client to a known origin instead of the developer's .env.local.
vi.mock('./auth-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./auth-client')>();
  return { ...actual, authClient: actual.createAuthClient('http://127.0.0.1:5000') };
});

const { authKeys, establishSession, loginWithPassword, refreshSession } = await import('./auth-queries');

const wireSession = {
  status: 'ok',
  user_id: 7,
  email: 'ash@example.com',
  provider: 'local',
  provider_id: '',
  access_token: 'token.value',
  access_expires_at: 1_800_000_000,
  access_expires_in: 3600,
  refresh_token: 'refresh.value',
  refresh_expires_at: 1_802_000_000,
  refresh_expires_in: 2592000,
  session_token: 'token.value',
  expires_at: 1_800_000_000,
  expires_in: 3600,
};

const wireRefreshedSession = {
  ...wireSession,
  access_token: 'new-access.token',
  access_expires_at: 1_800_003_600,
  refresh_token: 'new-refresh.token',
};

const wireUser = {
  id: 7,
  email: 'ash@example.com',
  provider: 'local',
  provider_id: '',
  display_name: 'Ash',
  created_at: 1_700_000_000,
  updated_at: 1_700_000_100,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function createQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

beforeEach(() => {
  useSessionStore.getState().clearSession();
  useSessionStore.setState(useSessionStore.getInitialState(), true);
});

describe('sign-in verification', () => {
  it('does not authenticate until /me confirms the session', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(wireSession))
      .mockResolvedValueOnce(jsonResponse(wireUser));
    vi.stubGlobal('fetch', fetchMock);
    const queryClient = createQueryClient();

    const user = await loginWithPassword(queryClient, { email: 'ash@example.com', password: 'secret' });

    expect(user.displayName).toBe('Ash');
    expect(useSessionStore.getState()).toMatchObject({ status: 'authenticated', token: 'token.value' });
    expect(fetchMock.mock.calls[0][0]).toBe(`${baseUrl}/login`);
    expect(fetchMock.mock.calls[1][0]).toBe(`${baseUrl}/me`);
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer token.value');
    expect(queryClient.getQueryData(authKeys.me())).toMatchObject({ id: 7, displayName: 'Ash' });
  });

  it('clears the credential when /me and the refresh are both rejected', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(jsonResponse(wireSession))
      .mockResolvedValueOnce(jsonResponse({ error: 'invalid_token', message: 'expired' }, 401))
      .mockResolvedValueOnce(jsonResponse({ error: 'invalid_refresh_token', message: 'expired' }, 401)));
    const queryClient = createQueryClient();

    await expect(
      loginWithPassword(queryClient, { email: 'ash@example.com', password: 'secret' }),
    ).rejects.toMatchObject({ code: 'invalid_refresh_token', status: 401 });

    expect(useSessionStore.getState()).toMatchObject({ status: 'unauthenticated', token: null });
    expect(queryClient.getQueryData(authKeys.me())).toBeUndefined();
  });

  it('keeps the credential and flags a retryable failure when /me cannot be reached', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(wireSession))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);
    const queryClient = createQueryClient();

    await expect(
      loginWithPassword(queryClient, { email: 'ash@example.com', password: 'secret' }),
    ).rejects.toMatchObject({ code: 'network_error' });

    expect(useSessionStore.getState()).toMatchObject({
      status: 'verification-error',
      token: 'token.value',
      verificationError: expect.stringContaining('Could not reach the API'),
    });
    expect(queryClient.getQueryData(authKeys.me())).toBeUndefined();
  });

  it('leaves the store untouched when login itself fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(
      jsonResponse({ error: 'invalid_credentials', message: 'invalid email or password' }, 401),
    ));
    const queryClient = createQueryClient();

    await expect(
      loginWithPassword(queryClient, { email: 'ash@example.com', password: 'wrong' }),
    ).rejects.toMatchObject({ code: 'invalid_credentials' });

    expect(useSessionStore.getState().status).toBe('unauthenticated');
    expect(useSessionStore.getState().token).toBeNull();
  });

  it('ignores a /me response that arrives after the session was cleared', async () => {
    let resolveMe: ((response: Response) => void) | undefined;
    const meResponse = new Promise<Response>((resolve) => {
      resolveMe = resolve;
    });
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse(wireSession))
      .mockReturnValueOnce(meResponse);
    vi.stubGlobal('fetch', fetchMock);
    const queryClient = createQueryClient();

    const pending = loginWithPassword(queryClient, { email: 'ash@example.com', password: 'secret' });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    useSessionStore.getState().clearSession();
    resolveMe?.(jsonResponse(wireUser));

    await expect(pending).rejects.toMatchObject({ code: 'invalid_token' });
    expect(useSessionStore.getState()).toMatchObject({ status: 'unauthenticated', token: null });
    expect(queryClient.getQueryData(authKeys.me())).toBeUndefined();
  });
});

function putAuthenticatedSession(overrides: Partial<{
  accessToken: string; refreshToken: string; userId: number; email: string;
  accessExpiresAt: number; refreshExpiresAt: number;
}> = {}) {
  const session = {
    accessToken: 'token.value',
    refreshToken: 'refresh.value',
    userId: 7,
    email: 'ash@example.com',
    provider: 'local' as const,
    providerId: '',
    accessExpiresAt: 1_800_000_000,
    refreshExpiresAt: 1_802_000_000,
    ...overrides,
  };
  useSessionStore.getState().beginVerification(session);
  useSessionStore.getState().markAuthenticated();
  return session;
}

describe('refresh lifecycle', () => {
  it('refreshes an expired access token and retries /me exactly once', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'invalid_token', message: 'expired' }, 401))
      .mockResolvedValueOnce(jsonResponse(wireRefreshedSession))
      .mockResolvedValueOnce(jsonResponse(wireUser));
    vi.stubGlobal('fetch', fetchMock);
    const queryClient = createQueryClient();

    const user = await establishSession(queryClient, {
      accessToken: 'token.value',
      refreshToken: 'refresh.value',
      userId: 7,
      email: 'ash@example.com',
      provider: 'local',
      providerId: '',
      accessExpiresAt: 1_800_000_000,
      refreshExpiresAt: 1_802_000_000,
    });

    expect(user.displayName).toBe('Ash');
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual([
      `${baseUrl}/me`,
      `${baseUrl}/refresh`,
      `${baseUrl}/me`,
    ]);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ refresh_token: 'refresh.value' });
    expect(useSessionStore.getState()).toMatchObject({
      status: 'authenticated',
      token: 'new-access.token',
      refreshToken: 'new-refresh.token',
    });
  });

  it('shares one refresh request across concurrent callers', async () => {
    putAuthenticatedSession();
    let resolveRefresh: ((response: Response) => void) | undefined;
    const pending = new Promise<Response>((resolve) => {
      resolveRefresh = resolve;
    });
    const fetchMock = vi.fn().mockReturnValue(pending);
    vi.stubGlobal('fetch', fetchMock);

    const first = refreshSession();
    const second = refreshSession();
    resolveRefresh?.(jsonResponse(wireRefreshedSession));

    await expect(first).resolves.toMatchObject({ accessToken: 'new-access.token' });
    await expect(second).resolves.toMatchObject({ accessToken: 'new-access.token' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('clears the session when the refresh token is rejected', async () => {
    putAuthenticatedSession();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      jsonResponse({ error: 'invalid_refresh_token', message: 'expired' }, 401),
    ));

    await expect(refreshSession()).rejects.toMatchObject({ code: 'invalid_refresh_token', status: 401 });
    expect(useSessionStore.getState()).toMatchObject({ status: 'unauthenticated', token: null, refreshToken: null });
  });

  it('does not overwrite a newer session with a stale refresh result', async () => {
    putAuthenticatedSession();
    let resolveRefresh: ((response: Response) => void) | undefined;
    const pending = new Promise<Response>((resolve) => {
      resolveRefresh = resolve;
    });
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(pending));

    const refreshing = refreshSession();
    // A different sign-in replaces the credential while refresh is in flight.
    useSessionStore.getState().beginVerification({
      accessToken: 'other.token',
      refreshToken: 'other.refresh',
      userId: 9,
      email: 'other@example.com',
      provider: 'local',
      providerId: '',
      accessExpiresAt: 1_800_000_000,
      refreshExpiresAt: 1_802_000_000,
    });
    resolveRefresh?.(jsonResponse(wireRefreshedSession));

    await expect(refreshing).rejects.toMatchObject({ code: 'invalid_token' });
    expect(useSessionStore.getState()).toMatchObject({
      token: 'other.token',
      refreshToken: 'other.refresh',
    });
  });
});

describe('establishSession', () => {
  it('does not mark a newer session authenticated from a stale attempt', async () => {
    let resolveMe: ((response: Response) => void) | undefined;
    const meResponse = new Promise<Response>((resolve) => {
      resolveMe = resolve;
    });
    vi.stubGlobal('fetch', vi.fn().mockReturnValueOnce(meResponse));
    const queryClient = createQueryClient();

    const pending = establishSession(queryClient, {
      accessToken: 'old.token',
      refreshToken: 'old.refresh',
      userId: 1,
      email: 'old@example.com',
      provider: 'local',
      providerId: '',
      accessExpiresAt: 1_800_000_000,
      refreshExpiresAt: 1_802_000_000,
    });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    // A newer sign-in replaces the credential while the old /me is pending.
    useSessionStore.getState().beginVerification({
      accessToken: 'new.token',
      refreshToken: 'new.refresh',
      userId: 2,
      email: 'new@example.com',
      provider: 'local',
      providerId: '',
      accessExpiresAt: 1_800_000_000,
      refreshExpiresAt: 1_802_000_000,
    });
    resolveMe?.(jsonResponse(wireUser));

    await expect(pending).rejects.toMatchObject({ code: 'invalid_token' });
    expect(useSessionStore.getState().token).toBe('new.token');
    expect(queryClient.getQueryData(authKeys.me())).toBeUndefined();
  });
});
