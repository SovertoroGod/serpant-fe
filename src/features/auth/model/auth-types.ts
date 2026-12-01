export const AUTH_PROVIDERS = ['local', 'google', 'github'] as const;
export type AuthProvider = (typeof AUTH_PROVIDERS)[number];

/** Backend minimum from `auth_store.register` (`len(password) < 10`). */
export const MIN_PASSWORD_LENGTH = 10;

/**
 * Server-issued credential pair. Live in memory, mirrored into tab-scoped
 * `sessionStorage` so a refresh can re-verify it, and never written to
 * `localStorage`.
 *
 * `accessToken` is short-lived and authorizes API calls; `refreshToken` is
 * long-lived, single-use per rotation, and only exchanges for a new pair.
 */
export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  userId: number;
  email: string;
  provider: AuthProvider;
  providerId: string;
  /** Unix seconds, as returned by the backend. Display/telemetry only. */
  accessExpiresAt: number;
  /** Unix seconds. Absolute deadline of the refresh-token family. */
  refreshExpiresAt: number;
};

export type AuthUser = {
  id: number;
  email: string;
  provider: AuthProvider;
  providerId: string;
  displayName: string;
  /** Unix seconds. */
  createdAt: number;
  /** Unix seconds. */
  updatedAt: number;
};

export type RegisterInput = {
  email: string;
  password: string;
  username: string;
};

export type LoginInput = {
  email: string;
  password: string;
};

export type AuthField = 'email' | 'password' | 'username';
export type FieldErrors = Partial<Record<AuthField, string>>;

/**
 * Error codes from `serpant-be` plus the transport codes this client adds.
 * Widen with `string` so a newer server code still surfaces instead of being
 * silently coerced.
 */
export type AuthErrorCode =
  | 'invalid_email'
  | 'invalid_username'
  | 'unsupported_provider'
  | 'weak_password'
  | 'email_exists'
  | 'invalid_credentials'
  | 'missing_token'
  | 'invalid_token'
  | 'invalid_refresh_token'
  | 'invalid_user'
  | 'invalid_config'
  | 'invalid_response'
  | 'network_error'
  | 'timeout'
  | 'http_error'
  | (string & {});

export class AuthError extends Error {
  readonly code: AuthErrorCode;
  readonly status: number;

  constructor(code: AuthErrorCode, message: string, status = 0) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
    this.status = status;
  }
}

export function isAuthError(value: unknown): value is AuthError {
  return value instanceof AuthError;
}
