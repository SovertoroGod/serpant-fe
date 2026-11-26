import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAuthClient, parseSession, parseUser } from './auth-client';

const baseUrl = 'http://127.0.0.1:5000';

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
  // Legacy aliases still emitted by the backend.
  session_token: 'token.value',
  expires_at: 1_800_000_000,
  expires_in: 3600,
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

function mockJson(body: unknown, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(body === undefined ? '' : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('response validation', () => {
  it('maps a session payload to domain fields', () => {
    expect(parseSession(wireSession)).toEqual({
      accessToken: 'token.value',
      refreshToken: 'refresh.value',
      userId: 7,
      email: 'ash@example.com',
      provider: 'local',
      providerId: '',
      accessExpiresAt: 1_800_000_000,
      refreshExpiresAt: 1_802_000_000,
    });
  });

  it('accepts the legacy session_token/expires_at aliases', () => {
    const legacy: Record<string, unknown> = { ...wireSession };
    delete legacy.access_token;
    delete legacy.access_expires_at;
    const parsed = parseSession(legacy);
    expect(parsed.accessToken).toBe('token.value');
    expect(parsed.accessExpiresAt).toBe(1_800_000_000);
  });

  it('defaults a missing provider to local', () => {
    const rest: Record<string, unknown> = { ...wireSession };
    delete rest.provider;
    expect(parseSession(rest).provider).toBe('local');
  });

  it.each([
    null,
    [],
    {},
    { ...wireSession, access_token: '' },
    { ...wireSession, refresh_token: '' },
    { ...wireSession, refresh_token: 7 },
    { ...wireSession, user_id: '7' },
    { ...wireSession, user_id: 0 },
    { ...wireSession, user_id: 1.5 },
    { ...wireSession, email: '' },
    { ...wireSession, provider: 'facebook' },
    { ...wireSession, access_expires_at: Number.POSITIVE_INFINITY },
    { ...wireSession, access_expires_at: Number.NaN },
    { ...wireSession, access_expires_at: 0 },
    { ...wireSession, refresh_expires_at: Number.NaN },
  ])('rejects a malformed session payload: %j', (payload) => {
    expect(() => parseSession(payload)).toThrowError(/unexpected auth response/);
  });

  it('maps a user payload to domain fields', () => {
    expect(parseUser(wireUser)).toEqual({
      id: 7,
      email: 'ash@example.com',
      provider: 'local',
      providerId: '',
      displayName: 'Ash',
      createdAt: 1_700_000_000,
      updatedAt: 1_700_000_100,
    });
  });

  it.each([
    null,
    {},
    { ...wireUser, id: 0 },
    { ...wireUser, email: 7 },
    { ...wireUser, provider: 'twitter' },
    { ...wireUser, created_at: 'now' },
    { ...wireUser, updated_at: Number.NaN },
  ])('rejects a malformed user payload: %j', (payload) => {
    expect(() => parseUser(payload)).toThrowError(/unexpected user response/);
  });
});

describe('registration', () => {
  it('posts only a local-account payload and returns the session', async () => {
    const fetchMock = mockJson(wireSession, 201);
    const client = createAuthClient(baseUrl);

    await expect(
      client.register({ email: ' Ash@Example.com ', password: 'correct horse', username: ' Ash ' }),
    ).resolves.toMatchObject({ accessToken: 'token.value', userId: 7 });

    expect(fetchMock).toHaveBeenCalledWith(
      `${baseUrl}/register`,
      expect.objectContaining({
        method: 'POST',
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        body: JSON.stringify({
          email: 'ash@example.com',
          password: 'correct horse',
          username: 'Ash',
          provider: 'local',
          provider_id: '',
        }),
      }),
    );
  });

  it('surfaces the backend duplicate-email code', async () => {
    mockJson({ error: 'email_exists', message: 'email is already registered' }, 409);
    const client = createAuthClient(baseUrl);
    await expect(
      client.register({ email: 'ash@example.com', password: 'correct horse', username: 'Ash' }),
    ).rejects.toMatchObject({ name: 'AuthError', code: 'email_exists', status: 409 });
  });
});

describe('login', () => {
  it('sends the local provider and returns the session', async () => {
    const fetchMock = mockJson(wireSession);
    const client = createAuthClient(baseUrl);

    await client.login({ email: 'ash@example.com', password: 'secret' });

    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      email: 'ash@example.com',
      password: 'secret',
      provider: 'local',
    });
  });

  it('surfaces invalid credentials', async () => {
    mockJson({ error: 'invalid_credentials', message: 'invalid email or password' }, 401);
    const client = createAuthClient(baseUrl);
    await expect(client.login({ email: 'ash@example.com', password: 'wrong' })).rejects.toMatchObject({
      code: 'invalid_credentials',
      status: 401,
    });
  });

  it('falls back to a generic message for a non-JSON error body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>Bad gateway</html>', { status: 502 })));
    const client = createAuthClient(baseUrl);
    await expect(client.login({ email: 'ash@example.com', password: 'secret' })).rejects.toMatchObject({
      code: 'http_error',
      status: 502,
    });
  });
});

describe('Google transport', () => {
  it('posts the challenge without credentials', async () => {
    const fetchMock = mockJson({ state: 'state', authorization_url: 'https://accounts.google.com/o/oauth2/auth?state=state' });
    await expect(createAuthClient(baseUrl).googleLogin('ab'.repeat(32))).resolves.toMatchObject({ state: 'state' });
    expect(fetchMock).toHaveBeenCalledWith(`${baseUrl}/oauth/google/login`, expect.objectContaining({
      method: 'POST', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
      body: JSON.stringify({ browser_challenge: 'ab'.repeat(32) }),
    }));
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('exchanges the exact callback payload for an in-memory session', async () => {
    const fetchMock = mockJson({ ...wireSession, provider: 'google' });
    const input = { state: 'state', code: 'code', browser_verifier: 'ab'.repeat(32) };
    await expect(createAuthClient(baseUrl).googleCallback(input)).resolves.toMatchObject({ accessToken: 'token.value', provider: 'google' });
    expect(fetchMock).toHaveBeenCalledWith(`${baseUrl}/oauth/google/callback`, expect.objectContaining({
      method: 'POST', credentials: 'omit', body: JSON.stringify(input),
    }));
  });

  it.each([null, {}, { state: '', authorization_url: 'url' }, { state: 'state', authorization_url: 7 }])('rejects malformed initiation %j', async (payload) => {
    mockJson(payload);
    await expect(createAuthClient(baseUrl).googleLogin('challenge')).rejects.toMatchObject({ code: 'invalid_response' });
  });

  it('surfaces callback rejection without retry', async () => {
    const fetchMock = mockJson({ error: 'invalid_state', message: 'Please start again.' }, 400);
    await expect(createAuthClient(baseUrl).googleCallback({ state: 'state', code: 'code', browser_verifier: 'verifier' }))
      .rejects.toMatchObject({ code: 'invalid_state', status: 400 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects a malformed callback session', async () => {
    mockJson({ session_token: 'token' });
    await expect(createAuthClient(baseUrl).googleCallback({ state: 'state', code: 'code', browser_verifier: 'verifier' }))
      .rejects.toMatchObject({ code: 'invalid_response' });
  });

  it('handles network errors without replay', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('offline'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(createAuthClient(baseUrl).googleCallback({ state: 'state', code: 'code', browser_verifier: 'verifier' }))
      .rejects.toMatchObject({ code: 'network_error' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('current user', () => {
  it('sends the bearer token and parses the user', async () => {
    const fetchMock = mockJson(wireUser);
    const client = createAuthClient(baseUrl);

    await expect(client.getCurrentUser('token.value')).resolves.toEqual({
      id: 7,
      email: 'ash@example.com',
      provider: 'local',
      providerId: '',
      displayName: 'Ash',
      createdAt: 1_700_000_000,
      updatedAt: 1_700_000_100,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      `${baseUrl}/me`,
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer token.value' }),
      }),
    );
  });

  it('refuses to call /me without a credential', async () => {
    const fetchMock = mockJson(wireUser);
    const client = createAuthClient(baseUrl);
    await expect(client.getCurrentUser(null)).rejects.toMatchObject({ code: 'missing_token', status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports an expired token from the backend as 401', async () => {
    mockJson({ error: 'invalid_token', message: 'Session token is invalid or expired' }, 401);
    const client = createAuthClient(baseUrl);
    await expect(client.getCurrentUser('stale')).rejects.toMatchObject({ code: 'invalid_token', status: 401 });
  });
});

describe('refresh', () => {
  it('exchanges the refresh token for a new pair', async () => {
    const fetchMock = mockJson({ ...wireSession, access_token: 'new.token', refresh_token: 'new.refresh' });
    const client = createAuthClient(baseUrl);

    await expect(client.refresh('refresh.value')).resolves.toMatchObject({
      accessToken: 'new.token',
      refreshToken: 'new.refresh',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      `${baseUrl}/refresh`,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ refresh_token: 'refresh.value' }),
      }),
    );
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('refuses to call /refresh without a credential', async () => {
    const fetchMock = mockJson(wireSession);
    const client = createAuthClient(baseUrl);
    await expect(client.refresh(null)).rejects.toMatchObject({ code: 'missing_token', status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('surfaces a rejected refresh token without retry', async () => {
    const fetchMock = mockJson({ error: 'invalid_refresh_token', message: 'expired' }, 401);
    const client = createAuthClient(baseUrl);
    await expect(client.refresh('stale.refresh')).rejects.toMatchObject({
      code: 'invalid_refresh_token',
      status: 401,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('logout', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reports confirmed revocation', async () => {
    const fetchMock = mockJson({ status: 'ok', message: 'logged out' });
    const client = createAuthClient(baseUrl);

    await expect(client.logout('token.value')).resolves.toEqual({ revoked: true });
    expect(fetchMock).toHaveBeenCalledWith(
      `${baseUrl}/logout`,
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer token.value' }),
      }),
    );
  });

  it('sends the refresh token so the family can be revoked', async () => {
    const fetchMock = mockJson({ status: 'ok' });
    const client = createAuthClient(baseUrl);

    await client.logout('token.value', 'refresh.value');

    expect(fetchMock).toHaveBeenCalledWith(
      `${baseUrl}/logout`,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ refresh_token: 'refresh.value' }),
      }),
    );
  });

  it('does not claim revocation when the request fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const client = createAuthClient(baseUrl);
    await expect(client.logout('token.value')).resolves.toEqual({ revoked: false });
  });

  it('does not claim revocation for a non-2xx response', async () => {
    mockJson({ error: 'invalid_token', message: 'expired' }, 401);
    const client = createAuthClient(baseUrl);
    await expect(client.logout('token.value')).resolves.toEqual({ revoked: false });
  });

  it('skips the request without a credential', async () => {
    const fetchMock = mockJson({ status: 'ok' });
    const client = createAuthClient(baseUrl);
    await expect(client.logout(null)).resolves.toEqual({ revoked: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('transport failures', () => {
  it('rejects invalid configuration before fetching', async () => {
    const fetchMock = mockJson(wireSession);
    const client = createAuthClient('');
    await expect(client.login({ email: 'ash@example.com', password: 'secret' })).rejects.toMatchObject({
      code: 'invalid_config',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects invalid JSON on success', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>', { status: 200 })));
    const client = createAuthClient(baseUrl);
    await expect(client.login({ email: 'ash@example.com', password: 'secret' })).rejects.toMatchObject({
      code: 'invalid_response',
    });
  });

  it('explains network failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const client = createAuthClient(baseUrl);
    await expect(client.login({ email: 'ash@example.com', password: 'secret' })).rejects.toMatchObject({
      code: 'network_error',
    });
  });

  it('times out a hanging request', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn((_url: string, options: RequestInit) => new Promise<Response>((_resolve, reject) => {
      options.signal?.addEventListener('abort', () => reject(options.signal?.reason), { once: true });
    }));
    vi.stubGlobal('fetch', fetchMock);
    const client = createAuthClient(baseUrl, { timeoutMs: 50 });

    const result = expect(client.login({ email: 'ash@example.com', password: 'secret' })).rejects.toMatchObject({
      code: 'timeout',
    });
    await vi.advanceTimersByTimeAsync(50);
    await result;
    expect(fetchMock.mock.calls[0][1].signal?.aborted).toBe(true);
  });
});
