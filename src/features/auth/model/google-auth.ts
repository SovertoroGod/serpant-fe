import type { AuthClient } from '../api/auth-client';
import { AuthError } from './auth-types';
import { safeRedirectPath } from './auth-validation';

export const GOOGLE_TRANSACTION_KEY = 'serpent-snap.google-transaction';
export const GOOGLE_TRANSACTION_TTL = 5 * 60_000;
type Transaction = { state: string; verifier: string; createdAt: number; redirect: string };

function failure(message = 'This Google sign-in link is invalid or expired. Please start again.') {
  return new AuthError('google_sign_in', message);
}

export function googleRedirect(value: unknown): string {
  const path = safeRedirectPath(value);
  if (!path || Array.from(path).some((char) => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127)) return '/';
  const url = new URL(path, 'https://frontend.invalid');
  if (url.origin !== 'https://frontend.invalid' || url.pathname.startsWith('/oauth/')) return '/';
  return path;
}

export function validateGoogleAuthorizationUrl(value: string, state: string): string {
  let url: URL;
  try { url = new URL(value); } catch { throw failure('Google returned an invalid sign-in address. Please start again.'); }
  if (url.origin !== 'https://accounts.google.com' || url.pathname !== '/o/oauth2/auth' ||
      url.username || url.password || url.hash || !state ||
      url.searchParams.getAll('state').length !== 1 || url.searchParams.get('state') !== state) {
    throw failure('Google returned an invalid sign-in address. Please start again.');
  }
  return url.href;
}

function storage(): Storage {
  try { return window.sessionStorage; } catch {
    throw failure('Allow session storage in this tab to use Google sign-in, or sign in with your password.');
  }
}

function storageFailure() {
  return failure('Google sign-in needs session storage in this tab. Please allow it and start again.');
}

export function consumeGoogleTransaction(search: string, now = Date.now()): { transaction: Transaction; code: string } {
  let raw: string | null;
  try {
    const store = storage();
    raw = store.getItem(GOOGLE_TRANSACTION_KEY);
    store.removeItem(GOOGLE_TRANSACTION_KEY); // Consume even denied or malformed callbacks.
  } catch { throw storageFailure(); }
  let value: unknown;
  try { value = JSON.parse(raw ?? 'null'); } catch { throw failure(); }
  if (!value || typeof value !== 'object') throw failure();
  const transaction = value as Transaction;
  const params = new URLSearchParams(search);
  if (typeof transaction.state !== 'string' || !transaction.state ||
      typeof transaction.verifier !== 'string' || !/^[a-f0-9]{64}$/.test(transaction.verifier) ||
      !Number.isFinite(transaction.createdAt) || now < transaction.createdAt ||
      now - transaction.createdAt >= GOOGLE_TRANSACTION_TTL ||
      params.getAll('state').length !== 1 || params.get('state') !== transaction.state) throw failure();
  if (params.has('error')) {
    throw failure(params.get('error') === 'access_denied'
      ? 'Google sign-in was cancelled. You can start again whenever you are ready.'
      : 'Google could not complete sign-in. Please start again.');
  }
  const code = params.get('code');
  if (params.getAll('code').length !== 1 || !code?.trim()) throw failure();
  return { transaction: { ...transaction, redirect: googleRedirect(transaction.redirect) }, code };
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

export async function startGoogleSignIn(client: AuthClient, redirect?: string): Promise<void> {
  const store = storage();
  try { store.removeItem(GOOGLE_TRANSACTION_KEY); } catch { throw storageFailure(); }
  if (!globalThis.crypto?.getRandomValues || !globalThis.crypto?.subtle) {
    throw failure('Google sign-in requires a secure browser connection. Use HTTPS or sign in with your password.');
  }
  const verifier = hex(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  const result = await client.googleLogin(challenge);
  const url = validateGoogleAuthorizationUrl(result.authorizationUrl, result.state);
  const transaction: Transaction = { state: result.state, verifier, createdAt: Date.now(), redirect: googleRedirect(redirect) };
  try { store.setItem(GOOGLE_TRANSACTION_KEY, JSON.stringify(transaction)); } catch { throw storageFailure(); }
  try { window.location.assign(url); } catch {
    try { store.removeItem(GOOGLE_TRANSACTION_KEY); } catch { /* Never exchange without a new callback. */ }
    throw failure('Unable to open Google sign-in. Please start again.');
  }
}

export async function exchangeGoogleCallback(client: AuthClient) {
  const search = window.location.search;
  // Scrub code, state, errors and fragment before validation or any request.
  window.history.replaceState(window.history.state, '', window.location.pathname);
  const { transaction, code } = consumeGoogleTransaction(search);
  const session = await client.googleCallback({ state: transaction.state, code, browser_verifier: transaction.verifier });
  return { session, redirect: transaction.redirect };
}
