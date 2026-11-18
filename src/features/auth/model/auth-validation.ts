import {
  MIN_PASSWORD_LENGTH,
  type FieldErrors,
  type LoginInput,
  type RegisterInput,
} from './auth-types';

/** Backend `_is_safe_identifier` requires "@" and a "." after it. */
export function validateEmail(value: string): string | null {
  const email = value.trim();
  if (!email) return 'Email is required.';
  if (!email.includes('@') || !email.split('@')[1]?.includes('.')) {
    return 'Enter a valid email address.';
  }
  return null;
}

/**
 * Login only requires a nonempty password: the backend enforces the minimum
 * length at registration, and existing accounts must not be blocked here.
 */
export function validateLoginPassword(value: string): string | null {
  return value ? null : 'Password is required.';
}

export function validatePassword(value: string): string | null {
  if (!value) return 'Password is required.';
  if (value.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  return null;
}

export function validateUsername(value: string): string | null {
  return value.trim() ? null : 'Username is required.';
}

export function validateRegistration(input: RegisterInput): FieldErrors {
  const errors: FieldErrors = {};
  const email = validateEmail(input.email);
  const password = validatePassword(input.password);
  const username = validateUsername(input.username);
  if (email) errors.email = email;
  if (password) errors.password = password;
  if (username) errors.username = username;
  return errors;
}

export function validateLogin(input: LoginInput): FieldErrors {
  const errors: FieldErrors = {};
  const email = validateEmail(input.email);
  const password = validateLoginPassword(input.password);
  if (email) errors.email = email;
  if (password) errors.password = password;
  return errors;
}

export function hasFieldErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

/**
 * Accepts only same-origin, absolute-path destinations so a crafted
 * `?redirect=` cannot send a freshly authenticated user off-site.
 */
export function safeRedirectPath(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return undefined;
  if (value.includes('\\') || value.includes('\n') || value.includes('\r')) return undefined;
  return value;
}
