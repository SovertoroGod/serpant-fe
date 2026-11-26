/**
 * Transport for the Flask auth API:
 *
 *   POST /register   {email, password, username, provider: "local"}
 *   POST /login      {email, password, provider: "local"}
 *   POST /logout     Authorization: Bearer <access>, {refresh_token}
 *   POST /refresh    {refresh_token} -> new access/refresh pair
 *   GET  /me         Authorization: Bearer <access>
 *
 * Responses are validated at this boundary; callers only see `AuthSession`,
 * `AuthUser`, or an `AuthError`. Tokens are never persisted here.
 */
import { getApiConfig } from '@/shared/api/config';
import {
  AUTH_PROVIDERS,
  AuthError,
  type AuthProvider,
  type AuthSession,
  type AuthUser,
  type LoginInput,
  type RegisterInput,
} from '../model/auth-types';

type RequestOptions = {
  method?: 'GET' | 'POST';
  body?: unknown;
  token?: string | null;
  signal?: AbortSignal;
  timeoutMs?: number;
};

type RawResponse = { status: number; data: unknown };

const INVALID_SESSION_RESPONSE = 'The API returned an unexpected auth response.';
const INVALID_USER_RESPONSE = 'The API returned an unexpected user response.';

function isProvider(value: unknown): value is AuthProvider {
  return typeof value === 'string' && (AUTH_PROVIDERS as readonly string[]).includes(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseSession(data: unknown): AuthSession {
  if (!isRecord(data)) throw new AuthError('invalid_response', INVALID_SESSION_RESPONSE);
  const {
    access_token, session_token, refresh_token, refresh_expires_at,
    access_expires_at, expires_at,
    user_id, email, provider = 'local', provider_id,
  } = data;

  // `session_token`/`expires_at` are legacy aliases for the access credential.
  const accessToken = typeof access_token === 'string' ? access_token : session_token;
  const accessExpiresAt = access_expires_at ?? expires_at;
  const refreshExpiresAt = refresh_expires_at ?? accessExpiresAt;

  if (
    typeof accessToken !== 'string' || !accessToken ||
    typeof refresh_token !== 'string' || !refresh_token ||
    !isFiniteNumber(user_id) || !Number.isInteger(user_id) || user_id <= 0 ||
    typeof email !== 'string' || !email ||
    !isProvider(provider) ||
    !isFiniteNumber(accessExpiresAt) || accessExpiresAt <= 0 ||
    !isFiniteNumber(refreshExpiresAt) || refreshExpiresAt <= 0
  ) {
    throw new AuthError('invalid_response', INVALID_SESSION_RESPONSE);
  }
  return {
    accessToken,
    refreshToken: refresh_token,
    userId: user_id,
    email,
    provider,
    providerId: typeof provider_id === 'string' ? provider_id : '',
    accessExpiresAt,
    refreshExpiresAt,
  };
}

export function parseUser(data: unknown): AuthUser {
  if (!isRecord(data)) throw new AuthError('invalid_response', INVALID_USER_RESPONSE);
  const { id, email, provider = 'local', provider_id, display_name, created_at, updated_at } = data;
  if (
    !isFiniteNumber(id) || !Number.isInteger(id) || id <= 0 ||
    typeof email !== 'string' || !email ||
    !isProvider(provider) ||
    !isFiniteNumber(created_at) ||
    !isFiniteNumber(updated_at)
  ) {
    throw new AuthError('invalid_response', INVALID_USER_RESPONSE);
  }
  return {
    id,
    email,
    provider,
    providerId: typeof provider_id === 'string' ? provider_id : '',
    displayName: typeof display_name === 'string' ? display_name : '',
    createdAt: created_at,
    updatedAt: updated_at,
  };
}

async function sendJson(baseUrl: string, path: string, options: RequestOptions = {}): Promise<RawResponse> {
  const config = getApiConfig(baseUrl);
  if (!config.ok) throw new AuthError('invalid_config', config.error);

  const { method = 'GET', body, token, signal, timeoutMs = 10_000 } = options;
  signal?.throwIfAborted();

  const controller = new AbortController();
  const cancel = () => controller.abort(signal?.reason);
  signal?.addEventListener('abort', cancel, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${config.baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: controller.signal,
    });

    const text = await response.text();
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        if (response.ok) {
          throw new AuthError('invalid_response', 'The API returned invalid JSON.', response.status);
        }
      }
    }
    return { status: response.status, data };
  } catch (error) {
    if (error instanceof AuthError) throw error;
    if (signal?.aborted) throw signal.reason;
    if (timedOut) throw new AuthError('timeout', 'The authentication request timed out.');
    if (error instanceof TypeError) {
      throw new AuthError(
        'network_error',
        'Could not reach the API. Check the backend, API URL, and CORS configuration.',
      );
    }
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

function errorFromResponse({ status, data }: RawResponse): AuthError {
  const body = isRecord(data) ? data : {};
  const code = typeof body.error === 'string' && body.error ? body.error : 'http_error';
  const message =
    typeof body.message === 'string' && body.message
      ? body.message
      : `The API returned HTTP ${status}.`;
  return new AuthError(code, message, status);
}

function expectOk(response: RawResponse): unknown {
  if (response.status < 200 || response.status >= 300) throw errorFromResponse(response);
  return response.data;
}

export type AuthClientOptions = { timeoutMs?: number };
export type AuthClient = ReturnType<typeof createAuthClient>;

export function createAuthClient(baseUrl: string, options: AuthClientOptions = {}) {
  const { timeoutMs } = options;

  async function register(input: RegisterInput, signal?: AbortSignal): Promise<AuthSession> {
    const response = await sendJson(baseUrl, '/register', {
      method: 'POST',
      timeoutMs,
      signal,
      body: {
        email: input.email.trim().toLowerCase(),
        password: input.password,
        username: input.username.trim(),
        // This form only creates local accounts. Provider identities are
        // established by the server's OAuth flow, never claimed here.
        provider: 'local',
        provider_id: '',
      },
    });
    return parseSession(expectOk(response));
  }

  async function login(input: LoginInput, signal?: AbortSignal): Promise<AuthSession> {
    const response = await sendJson(baseUrl, '/login', {
      method: 'POST',
      timeoutMs,
      signal,
      body: {
        email: input.email.trim().toLowerCase(),
        password: input.password,
        provider: 'local',
      },
    });
    return parseSession(expectOk(response));
  }

  async function getCurrentUser(token: string | null, signal?: AbortSignal): Promise<AuthUser> {
    if (!token) throw new AuthError('missing_token', 'Sign in to continue.', 401);
    const response = await sendJson(baseUrl, '/me', { token, signal, timeoutMs });
    return parseUser(expectOk(response));
  }

  /** Exchanges a refresh token for a new access/refresh pair. */
  async function refresh(refreshToken: string | null, signal?: AbortSignal): Promise<AuthSession> {
    if (!refreshToken) throw new AuthError('missing_token', 'Sign in to continue.', 401);
    const response = await sendJson(baseUrl, '/refresh', {
      method: 'POST',
      body: { refresh_token: refreshToken },
      signal,
      timeoutMs,
    });
    return parseSession(expectOk(response));
  }

  /**
   * Best-effort server revocation. The caller clears local credential state
   * regardless of the result, because clearing local state is all this client
   * can guarantee when the network fails.
   */
  async function logout(
    token: string | null,
    refreshToken?: string | null,
  ): Promise<{ revoked: boolean }> {
    if (!token && !refreshToken) return { revoked: false };
    try {
      const response = await sendJson(baseUrl, '/logout', {
        method: 'POST',
        token,
        body: refreshToken ? { refresh_token: refreshToken } : undefined,
        timeoutMs,
      });
      return { revoked: response.status >= 200 && response.status < 300 };
    } catch {
      return { revoked: false };
    }
  }

  async function googleLogin(browserChallenge: string) {
    const data = expectOk(await sendJson(baseUrl, '/oauth/google/login', {
      method: 'POST', timeoutMs, body: { browser_challenge: browserChallenge },
    }));
    if (!isRecord(data) || typeof data.state !== 'string' || !data.state ||
        typeof data.authorization_url !== 'string') {
      throw new AuthError('invalid_response', 'Google sign-in could not be started. Please try again.');
    }
    return { state: data.state, authorizationUrl: data.authorization_url };
  }

  async function googleCallback(input: { state: string; code: string; browser_verifier: string }) {
    return parseSession(expectOk(await sendJson(baseUrl, '/oauth/google/callback', {
      method: 'POST', timeoutMs: timeoutMs ?? 45_000, body: input,
    })));
  }

  return { register, login, getCurrentUser, refresh, logout, googleLogin, googleCallback };
}

export const authClient = createAuthClient(import.meta.env.VITE_API_BASE_URL ?? '');
