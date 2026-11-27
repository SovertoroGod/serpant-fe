import { getApiConfig } from '@/shared/api/config';
import {
  parsePredictionResult,
  PredictionError,
  type PredictionErrorCode,
  type PredictionResult,
} from '../model/prediction-types';

const DEFAULT_TIMEOUT_MS = 60_000;

const SERVER_ERROR_CODES: Record<string, PredictionErrorCode> = {
  invalid_upload: 'invalid_file',
  invalid_image: 'invalid_image',
  unsupported_image_type: 'unsupported_type',
  upload_too_large: 'file_too_large',
  image_too_large: 'image_too_large',
  model_unavailable: 'model_unavailable',
  prediction_busy: 'prediction_busy',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function errorFromResponse(status: number, data: unknown): PredictionError {
  const code = isRecord(data) && typeof data.error === 'string' ? data.error : '';
  const message = isRecord(data) && typeof data.message === 'string' ? data.message.trim() : '';
  const mapped = SERVER_ERROR_CODES[code];

  if (mapped) {
    return new PredictionError(mapped, message || 'The image could not be identified.', status);
  }
  if (status === 413) {
    return new PredictionError('file_too_large', message || 'The upload is too large.', status);
  }
  if (status === 415) {
    return new PredictionError(
      'unsupported_type',
      message || 'Upload a JPEG or PNG image.',
      status,
    );
  }
  if (status >= 500) {
    return new PredictionError(
      'server_error',
      message || 'The prediction service had a problem. Try again in a moment.',
      status,
    );
  }
  return new PredictionError(
    'invalid_file',
    message || 'The image could not be identified. Try another photo.',
    status,
  );
}

/**
 * Sends one photo to `POST /predict` as multipart form data.
 *
 * The browser sets the multipart boundary; retries are deliberately left to the
 * caller so an expensive, ambiguous request is never sent on its own.
 */
export async function predictImage(
  file: Blob,
  {
    filename = 'snake-photo',
    baseUrl = import.meta.env.VITE_API_BASE_URL ?? '',
    token,
    signal,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  }: {
    filename?: string;
    baseUrl?: string;
    /** When present, the backend stores the prediction in this user's history. */
    token?: string | null;
    signal?: AbortSignal;
    timeoutMs?: number;
  } = {},
): Promise<PredictionResult> {
  const config = getApiConfig(baseUrl);
  if (!config.ok) throw new PredictionError('server_error', config.error);
  signal?.throwIfAborted();

  const controller = new AbortController();
  const cancel = () => controller.abort(signal?.reason);
  signal?.addEventListener('abort', cancel, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const body = new FormData();
  body.append('image', file, filename);

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const response = await fetch(`${config.baseUrl}/predict`, {
      method: 'POST',
      headers,
      body,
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
        data = null;
      }
    }

    if (!response.ok) throw errorFromResponse(response.status, data);
    return parsePredictionResult(data);
  } catch (error) {
    if (signal?.aborted) throw signal.reason;
    if (timedOut) {
      throw new PredictionError(
        'timeout',
        'The prediction took too long. Check your connection and try again.',
      );
    }
    if (error instanceof TypeError) {
      throw new PredictionError(
        'network_error',
        'Could not reach the prediction service. Check the API URL and connection.',
      );
    }
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}
