import { getApiConfig } from '@/shared/api/config';

export type HealthResponse = {
  status: 'ok';
  service: 'serpent-snap-api';
};

function isHealthResponse(value: unknown): value is HealthResponse {
  return (
    typeof value === 'object' && value !== null &&
    'status' in value && value.status === 'ok' &&
    'service' in value && value.service === 'serpent-snap-api'
  );
}

export async function checkHealth(
  baseUrl: string,
  { signal, timeoutMs = 5_000 }: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<HealthResponse> {
  const config = getApiConfig(baseUrl);
  if (!config.ok) throw new Error(config.error);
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
    const response = await fetch(`${config.baseUrl}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`API returned HTTP ${response.status}.`);

    const data: unknown = await response.json();
    if (!isHealthResponse(data)) {
      throw new Error('API returned an unexpected health response.');
    }
    return { status: data.status, service: data.service };
  } catch (error) {
    if (signal?.aborted) throw signal.reason;
    if (timedOut) throw new Error('API health check timed out. Check the backend and try again.');
    if (error instanceof SyntaxError) throw new Error('API returned invalid JSON.');
    if (error instanceof TypeError) {
      throw new Error('Could not reach the API. Check the backend, API URL, and CORS configuration.');
    }
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}
