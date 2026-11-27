import { getApiConfig } from '@/shared/api/config';
import { refreshSession } from '@/features/auth/api/auth-queries';
import { useSessionStore } from '@/features/auth/model/session-store';
import {
  HistoryError,
  isHistoryError,
  parseHistoryList,
  type PredictionHistoryItem,
} from '../model/history-types';

const LIST_TIMEOUT_MS = 20_000;
const IMAGE_TIMEOUT_MS = 30_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function errorFromResponse(status: number, data: unknown): HistoryError {
  const body = isRecord(data) ? data : {};
  const code = typeof body.error === 'string' ? body.error : 'server_error';
  const message =
    typeof body.message === 'string' && body.message
      ? body.message
      : 'The prediction history could not be loaded.';

  if (code === 'missing_token' || code === 'invalid_token' || status === 401) {
    return new HistoryError('invalid_token', message, 401);
  }
  if (status === 404) return new HistoryError('not_found', message, 404);
  return new HistoryError('server_error', message, status);
}

/**
 * Runs an authorized request, refreshing the access token once on a 401.
 * The refresh helper clears the session if the credential is truly gone.
 */
async function withAuth<T>(run: (token: string) => Promise<T>): Promise<T> {
  const token = useSessionStore.getState().token;
  if (!token) {
    throw new HistoryError('missing_token', 'Sign in to view your prediction history.', 401);
  }

  try {
    return await run(token);
  } catch (error) {
    if (!isHistoryError(error) || error.status !== 401) throw error;
    try {
      await refreshSession();
    } catch {
      throw error;
    }
    const nextToken = useSessionStore.getState().token;
    if (!nextToken) throw error;
    return run(nextToken);
  }
}

async function request(
  path: string,
  token: string,
  signal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<Response> {
  const config = getApiConfig(import.meta.env.VITE_API_BASE_URL ?? '');
  if (!config.ok) throw new HistoryError('invalid_config', config.error);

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
    return await fetch(`${config.baseUrl}${path}`, {
      method: 'GET',
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: controller.signal,
    });
  } catch (error) {
    if (signal?.aborted) throw signal.reason;
    if (timedOut) {
      throw new HistoryError('timeout', 'Loading your history took too long. Try again.');
    }
    if (error instanceof TypeError) {
      throw new HistoryError(
        'network_error',
        'Could not reach the history service. Check your connection and try again.',
      );
    }
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

export async function fetchPredictionHistory(
  signal?: AbortSignal,
): Promise<PredictionHistoryItem[]> {
  return withAuth(async (token) => {
    const response = await request('/history', token, signal, LIST_TIMEOUT_MS);
    const text = await response.text();
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        if (response.ok) {
          throw new HistoryError(
            'invalid_response',
            'The history service returned invalid JSON.',
            response.status,
          );
        }
      }
    }
    if (!response.ok) throw errorFromResponse(response.status, data);
    return parseHistoryList(data);
  });
}

/** Fetches one stored image as a blob so the bearer token never enters a URL. */
export async function fetchPredictionImage(
  predictionId: number,
  signal?: AbortSignal,
): Promise<Blob> {
  return withAuth(async (token) => {
    const response = await request(
      `/history/${predictionId}/image`,
      token,
      signal,
      IMAGE_TIMEOUT_MS,
    );
    if (!response.ok) {
      let data: unknown = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }
      throw errorFromResponse(response.status, data);
    }
    return response.blob();
  });
}
