import { describe, expect, it } from 'vitest';
import {
  hasFieldErrors,
  safeRedirectPath,
  validateEmail,
  validateLogin,
  validateLoginPassword,
  validatePassword,
  validateRegistration,
  validateUsername,
} from './auth-validation';
import { MIN_PASSWORD_LENGTH } from './auth-types';

describe('email validation', () => {
  it.each(['', '   ', 'invalid', 'user@localhost', 'user@example'])('rejects %j', (email) => {
    expect(validateEmail(email)).not.toBeNull();
  });

  it('accepts an address with a dotted domain', () => {
    expect(validateEmail(' ash@example.com ')).toBeNull();
  });
});

describe('password validation', () => {
  it('requires only nonempty input for login', () => {
    expect(validateLoginPassword('short')).toBeNull();
    expect(validateLoginPassword('')).toBe('Password is required.');
  });

  it('enforces the registration minimum', () => {
    expect(validatePassword('x'.repeat(MIN_PASSWORD_LENGTH - 1))).toContain(String(MIN_PASSWORD_LENGTH));
    expect(validatePassword('x'.repeat(MIN_PASSWORD_LENGTH))).toBeNull();
  });
});

describe('username validation', () => {
  it('rejects blank values', () => {
    expect(validateUsername('   ')).toBe('Username is required.');
    expect(validateUsername('Ash')).toBeNull();
  });
});

describe('form validation', () => {
  it('reports every registration problem at once', () => {
    const errors = validateRegistration({ email: 'bad', password: 'short', username: '' });
    expect(errors).toEqual({
      email: expect.any(String),
      password: expect.any(String),
      username: expect.any(String),
    });
    expect(hasFieldErrors(errors)).toBe(true);
  });

  it('accepts a valid registration', () => {
    expect(validateRegistration({ email: 'ash@example.com', password: 'longenough', username: 'Ash' })).toEqual({});
  });

  it('does not impose registration length rules on login', () => {
    expect(validateLogin({ email: 'ash@example.com', password: 'short' })).toEqual({});
  });
});

describe('redirect safety', () => {
  it.each(['/account', '/account?tab=security'])('allows internal paths: %s', (value) => {
    expect(safeRedirectPath(value)).toBe(value);
  });

  it.each([
    undefined,
    null,
    '',
    'account',
    '//evil.example',
    'https://evil.example',
    '/\\evil.example',
    '/account\n',
    '/account\r',
    42,
  ])('rejects an unsafe destination: %j', (value) => {
    expect(safeRedirectPath(value)).toBeUndefined();
  });
});
