import { afterEach, describe, expect, it, vi } from 'vitest';
import { predictImage } from './prediction-client';

const BASE = 'http://localhost:5000';
const BODY = {
  model_id: 'mobilenetv2-clean',
  status: 'accepted',
  predicted_class: 'banded_krait',
  confidence: 0.91,
  threshold: 0.4586234390735627,
};

function imageFile() {
  return new File([new Uint8Array([1, 2, 3])], 'snake.png', { type: 'image/png' });
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('predictImage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('posts one image field as multipart without setting the boundary', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(BODY));
    vi.stubGlobal('fetch', fetchMock);

    const result = await predictImage(imageFile(), { baseUrl: BASE, filename: 'snake.png' });

    expect(result).toEqual({
      modelId: 'mobilenetv2-clean',
      status: 'accepted',
      predictedClass: 'banded_krait',
      confidence: 0.91,
      threshold: 0.4586234390735627,
    });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${BASE}/predict`);
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('omit');
    expect(init.cache).toBe('no-store');
    expect(init.headers).toEqual({ Accept: 'application/json' });
    expect(init.body).toBeInstanceOf(FormData);

    const body = init.body as FormData;
    expect([...body.keys()]).toEqual(['image']);
    expect(body.get('image')).toBeInstanceOf(File);
  });

  it('maps a documented server error to a stable client code', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(
          { error: 'unsupported_image_type', message: 'Upload a JPEG or PNG image.' },
          415,
        ),
      ),
    );

    await expect(predictImage(imageFile(), { baseUrl: BASE })).rejects.toMatchObject({
      name: 'PredictionError',
      code: 'unsupported_type',
      status: 415,
    });
  });

  it('maps a busy model to its own code', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ error: 'prediction_busy', message: 'Busy.' }, 503),
      ),
    );
    await expect(predictImage(imageFile(), { baseUrl: BASE })).rejects.toMatchObject({
      code: 'prediction_busy',
    });
  });

  it('handles non-JSON failures without crashing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>proxy error</html>', { status: 502 })),
    );
    await expect(predictImage(imageFile(), { baseUrl: BASE })).rejects.toMatchObject({
      code: 'server_error',
      status: 502,
    });
  });

  it('rejects malformed success bodies', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ status: 'accepted' })));
    await expect(predictImage(imageFile(), { baseUrl: BASE })).rejects.toMatchObject({
      code: 'invalid_response',
    });
  });

  it('times out instead of waiting forever', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () =>
              reject(new DOMException('Aborted', 'AbortError')),
            );
          }),
      ),
    );

    await expect(predictImage(imageFile(), { baseUrl: BASE, timeoutMs: 5 })).rejects.toMatchObject({
      code: 'timeout',
    });
  });

  it('honours an external abort signal', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener('abort', () =>
              reject(new DOMException('Aborted', 'AbortError')),
            );
          }),
      ),
    );

    const controller = new AbortController();
    const reason = new Error('replaced');
    const pending = predictImage(imageFile(), { baseUrl: BASE, signal: controller.signal });
    controller.abort(reason);

    await expect(pending).rejects.toBe(reason);
  });

  it('fails before fetching when the API URL is invalid', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(predictImage(imageFile(), { baseUrl: 'not-a-url' })).rejects.toMatchObject({
      code: 'server_error',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
