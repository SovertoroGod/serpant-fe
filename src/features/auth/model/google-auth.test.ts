import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthClient } from '../api/auth-client';
import {
  consumeGoogleTransaction, exchangeGoogleCallback, GOOGLE_TRANSACTION_KEY,
  GOOGLE_TRANSACTION_TTL, googleRedirect, startGoogleSignIn, validateGoogleAuthorizationUrl,
} from './google-auth';

const now = 1_800_000_000_000;
const transaction = { state: 'expected', verifier: 'ab'.repeat(32), createdAt: now, redirect: '/account?tab=profile' };
const authorizationUrl = 'https://accounts.google.com/o/oauth2/auth?state=expected';
let values: Map<string, string>;
const setItem = vi.fn((key: string, value: string) => { values.set(key, value); });
const assign = vi.fn();
const replaceState = vi.fn();
const client = {
  googleLogin: vi.fn(), googleCallback: vi.fn(),
} as unknown as AuthClient;

beforeEach(() => {
  vi.clearAllMocks();
  values = new Map([[GOOGLE_TRANSACTION_KEY, JSON.stringify(transaction)]]);
  vi.stubGlobal('window', {
    sessionStorage: { getItem: (key: string) => values.get(key) ?? null, setItem, removeItem: (key: string) => values.delete(key) },
    location: { search: '?state=expected&code=secret', pathname: '/oauth/google/callback', assign },
    history: { state: { key: 'router' }, replaceState },
  });
  vi.spyOn(Date, 'now').mockReturnValue(now);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('Google transaction validation', () => {
  it('consumes a matching transaction once', () => {
    expect(consumeGoogleTransaction('?state=expected&code=secret')).toEqual({ transaction, code: 'secret' });
    expect(values.size).toBe(0);
    expect(() => consumeGoogleTransaction('?state=expected&code=secret')).toThrow(/invalid or expired/);
  });
  it.each([
    '?code=secret', '?state=wrong&code=secret', '?state=expected',
    '?state=expected&state=expected&code=secret', '?state=expected&code=a&code=b',
    '?state=expected&code=',
  ])('rejects malformed callback %s and consumes it', (search) => {
    expect(() => consumeGoogleTransaction(search)).toThrow();
    expect(values.size).toBe(0);
  });
  it.each([null, {}, { ...transaction, verifier: 'tampered' },
    { ...transaction, createdAt: now - GOOGLE_TRANSACTION_TTL },
    { ...transaction, createdAt: now + 1 }, { ...transaction, createdAt: 'now' },
  ])('rejects missing, expired or tampered transactions %j', (value) => {
    values.set(GOOGLE_TRANSACTION_KEY, JSON.stringify(value));
    expect(() => consumeGoogleTransaction('?state=expected&code=secret')).toThrow();
  });
  it('rejects broken storage JSON', () => {
    values.set(GOOGLE_TRANSACTION_KEY, '{');
    expect(() => consumeGoogleTransaction('?state=expected&code=secret')).toThrow();
  });
  it.each(['access_denied', 'server_error'])('handles Google error %s without exchange', async (error) => {
    window.location.search = `?state=expected&error=${error}`;
    await expect(exchangeGoogleCallback(client)).rejects.toThrow(error === 'access_denied' ? /cancelled/ : /could not complete/);
    expect(client.googleCallback).not.toHaveBeenCalled();
    expect(replaceState).toHaveBeenCalledWith({ key: 'router' }, '', '/oauth/google/callback');
    expect(values.size).toBe(0);
  });
  it('scrubs and consumes before exchange, and never replays a failed request', async () => {
    vi.mocked(client.googleCallback).mockImplementation(async (input) => {
      expect(replaceState).toHaveBeenCalled();
      expect(values.size).toBe(0);
      expect(input).toEqual({ state: 'expected', code: 'secret', browser_verifier: transaction.verifier });
      throw new Error('offline');
    });
    await expect(exchangeGoogleCallback(client)).rejects.toThrow('offline');
    await expect(exchangeGoogleCallback(client)).rejects.toThrow(/invalid or expired/);
    expect(client.googleCallback).toHaveBeenCalledTimes(1);
  });
  it('fails closed when storage is blocked', async () => {
    Object.defineProperty(window, 'sessionStorage', { get: () => { throw new Error('blocked'); } });
    await expect(exchangeGoogleCallback(client)).rejects.toThrow(/session storage/);
    expect(client.googleCallback).not.toHaveBeenCalled();
  });
});

describe('Google destinations', () => {
  it('defaults to the landing page and preserves explicit account destinations', () => {
    expect(googleRedirect(undefined)).toBe('/');
    expect(googleRedirect('/')).toBe('/');
    expect(googleRedirect('/account')).toBe('/account');
  });
  it('accepts only the expected Google endpoint and state', () => {
    expect(validateGoogleAuthorizationUrl(authorizationUrl, 'expected')).toBe(authorizationUrl);
  });
  it.each([
    'https://evil.test/o/oauth2/auth?state=expected',
    'http://accounts.google.com/o/oauth2/auth?state=expected',
    'https://accounts.google.com.evil.test/o/oauth2/auth?state=expected',
    'https://accounts.google.com:444/o/oauth2/auth?state=expected',
    'https://user@accounts.google.com/o/oauth2/auth?state=expected',
    'https://accounts.google.com/other?state=expected',
    `${authorizationUrl}#fragment`, `${authorizationUrl}&state=expected`,
    'https://accounts.google.com/o/oauth2/auth?state=wrong', 'not a URL',
  ])('rejects untrusted authorization URL %s', (url) => {
    expect(() => validateGoogleAuthorizationUrl(url, 'expected')).toThrow();
  });
  it.each(['https://evil.test', '//evil.test', '/\\evil.test', '/\t/evil.test', '/oauth/google/callback'])('rejects unsafe return destination %s', (path) => {
    expect(googleRedirect(path)).toBe('/');
  });
});

describe('starting Google sign-in', () => {
  it('handles unavailable crypto', async () => {
    vi.stubGlobal('crypto', undefined);
    await expect(startGoogleSignIn(client)).rejects.toThrow(/secure browser/);
    expect(client.googleLogin).not.toHaveBeenCalled();
  });
  it('stores only the short-lived transaction before redirecting', async () => {
    const digest = vi.fn().mockResolvedValue(new Uint8Array(32).fill(205).buffer);
    vi.stubGlobal('crypto', { getRandomValues: (bytes: Uint8Array) => bytes.fill(171), subtle: { digest } });
    vi.mocked(client.googleLogin).mockResolvedValue({ state: 'expected', authorizationUrl });
    assign.mockImplementationOnce(() => {
      expect(JSON.parse(values.get(GOOGLE_TRANSACTION_KEY)!)).toEqual(transaction);
    });
    await startGoogleSignIn(client, transaction.redirect);
    expect(client.googleLogin).toHaveBeenCalledWith('cd'.repeat(32));
    expect(digest).toHaveBeenCalledWith('SHA-256', new TextEncoder().encode('ab'.repeat(32)));
    expect(assign).toHaveBeenCalledWith(authorizationUrl);
  });
});
