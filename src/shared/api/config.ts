export type ApiConfig =
  | { ok: true; baseUrl: string; origin: string }
  | { ok: false; error: string };

/**
 * Validates the public build-time API URL. The value comes from
 * `VITE_API_BASE_URL`; it must be an absolute HTTP(S) origin, optionally with a
 * base path, and never carries credentials, a query, or a fragment.
 */
export function getApiConfig(value: string | undefined): ApiConfig {
  if (!value?.trim()) {
    return {
      ok: false,
      error: 'VITE_API_BASE_URL is missing. Set the public API URL in your environment and restart or rebuild the frontend.',
    };
  }

  try {
    const url = new URL(value.trim());
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username || url.password || url.search || url.hash
    ) {
      throw new Error('Invalid API URL');
    }
    return {
      ok: true,
      baseUrl: url.href.replace(/\/+$/, ''),
      origin: url.origin,
    };
  } catch {
    return {
      ok: false,
      error: 'VITE_API_BASE_URL must be an absolute HTTP(S) URL without credentials, a query, or a fragment.',
    };
  }
}
