import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkHealth } from './api';
import { getApiConfig } from '@/shared/api/config';

const baseUrl = 'http://127.0.0.1:5000';
const healthy = { status: 'ok', service: 'serpent-snap-api' };

function mockResponse(body: unknown, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function mockPendingRequest() {
  const fetchMock = vi.fn((_url: string, options: RequestInit) => new Promise<Response>((_resolve, reject) => {
    options.signal?.addEventListener('abort', () => reject(options.signal?.reason), { once: true });
  }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('API configuration', () => {
  it.each([undefined, '', '   '])('reports missing configuration without a localhost fallback: %s', (value) => {
    expect(getApiConfig(value)).toMatchObject({ ok: false, error: expect.stringContaining('VITE_API_BASE_URL is missing') });
  });

  it.each(['/api', 'invalid', 'ftp://example.com', 'https://user:secret@example.com', 'https://example.com?secret=value', 'https://example.com#fragment'])('rejects invalid or credential-bearing configuration: %s', (value) => {
    expect(getApiConfig(value).ok).toBe(false);
  });

  it('normalizes trailing slashes and preserves an optional base path', () => {
    expect(getApiConfig(' https://example.com/api/// ')).toEqual({
      ok: true, baseUrl: 'https://example.com/api', origin: 'https://example.com',
    });
  });
});

describe('health check', () => {
  it('requests the configured health endpoint without credentials', async () => {
    const fetchMock = mockResponse(healthy);
    await expect(checkHealth(`${baseUrl}/`)).resolves.toEqual(healthy);
    expect(fetchMock).toHaveBeenCalledWith(`${baseUrl}/health`, expect.objectContaining({
      method: 'GET', credentials: 'omit', cache: 'no-store', signal: expect.any(AbortSignal),
    }));
  });

  it('supports a deployment base path', async () => {
    const fetchMock = mockResponse(healthy);
    await checkHealth('https://example.com/api');
    expect(fetchMock.mock.calls[0][0]).toBe('https://example.com/api/health');
  });

  it('rejects invalid configuration before fetching', async () => {
    const fetchMock = mockResponse(healthy);
    await expect(checkHealth('')).rejects.toThrow('VITE_API_BASE_URL is missing');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports HTTP failures rather than trusting their bodies', async () => {
    mockResponse(healthy, 503);
    await expect(checkHealth(baseUrl)).rejects.toThrow('HTTP 503');
  });

  it.each([null, [], 'ok', {}, { status: 'ok' }, { status: 'failed', service: 'serpent-snap-api' }, { status: 'ok', service: 'other-api' }])('rejects an unexpected payload: %j', async (body) => {
    mockResponse(body);
    await expect(checkHealth(baseUrl)).rejects.toThrow('unexpected health response');
  });

  it('reports invalid JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>not JSON</html>')));
    await expect(checkHealth(baseUrl)).rejects.toThrow('invalid JSON');
  });

  it('explains network and CORS failures', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(checkHealth(baseUrl)).rejects.toThrow('CORS configuration');
  });

  it('aborts requests after the timeout and clears its timer', async () => {
    vi.useFakeTimers();
    const fetchMock = mockPendingRequest();
    const result = expect(checkHealth(baseUrl, { timeoutMs: 100 })).rejects.toThrow('timed out');
    await vi.advanceTimersByTimeAsync(100);
    await result;
    expect(fetchMock.mock.calls[0][1].signal?.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('forwards caller cancellation and removes its listener', async () => {
    vi.useFakeTimers();
    const fetchMock = mockPendingRequest();
    const controller = new AbortController();
    const removeListener = vi.spyOn(controller.signal, 'removeEventListener');
    const result = expect(checkHealth(baseUrl, { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
    controller.abort();
    await result;
    expect(fetchMock.mock.calls[0][1].signal?.aborted).toBe(true);
    expect(removeListener).toHaveBeenCalledWith('abort', expect.any(Function));
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not fetch for an already-cancelled caller', async () => {
    const fetchMock = mockResponse(healthy);
    const controller = new AbortController();
    controller.abort();
    await expect(checkHealth(baseUrl, { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('clears the timeout after success', async () => {
    vi.useFakeTimers();
    mockResponse(healthy);
    await checkHealth(baseUrl);
    expect(vi.getTimerCount()).toBe(0);
  });
});
