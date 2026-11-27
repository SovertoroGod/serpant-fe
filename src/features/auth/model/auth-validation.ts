import { translate, type Language } from '@/shared/i18n/i18n';
import {
  MIN_PASSWORD_LENGTH,
  type FieldErrors,
  type LoginInput,
  type RegisterInput,
} from './auth-types';

/** Backend `_is_safe_identifier` requires "@" and a "." after it. */
export function validateEmail(value: string, language: Language = 'en'): string | null {
  const email = value.trim();
  if (!email) return translate(language, 'validation.emailRequired');
  if (!email.includes('@') || !email.split('@')[1]?.includes('.')) {
    return translate(language, 'validation.emailInvalid');
  }
  return null;
}

/**
 * Login only requires a nonempty password: the backend enforces the minimum
 * length at registration, and existing accounts must not be blocked here.
 */
export function validateLoginPassword(value: string, language: Language = 'en'): string | null {
  return value ? null : translate(language, 'validation.passwordRequired');
}

export function validatePassword(value: string, language: Language = 'en'): string | null {
  if (!value) return translate(language, 'validation.passwordRequired');
  if (value.length < MIN_PASSWORD_LENGTH) {
    return translate(language, 'validation.passwordMin', { count: MIN_PASSWORD_LENGTH });
  }
  return null;
}

export function validateUsername(value: string, language: Language = 'en'): string | null {
  return value.trim() ? null : translate(language, 'validation.usernameRequired');
}

export function validateRegistration(input: RegisterInput, language: Language = 'en'): FieldErrors {
  const errors: FieldErrors = {};
  const email = validateEmail(input.email, language);
  const password = validatePassword(input.password, language);
  const username = validateUsername(input.username, language);
  if (email) errors.email = email;
  if (password) errors.password = password;
  if (username) errors.username = username;
  return errors;
}

export function validateLogin(input: LoginInput, language: Language = 'en'): FieldErrors {
  const errors: FieldErrors = {};
  const email = validateEmail(input.email, language);
  const password = validateLoginPassword(input.password, language);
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
