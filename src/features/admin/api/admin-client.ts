import { buildSpeciesQueryString } from '@/features/home/api/species-api';
import { isSpeciesLabel, type SpeciesLabel } from '@/features/home/data/species';
import { getApiConfig } from '@/shared/api/config';
import {
  AdminError,
  type AdminIdentity,
  type AdminLoginInput,
  type AdminSession,
  type AdminSpeciesSlot,
  type PaginatedAdminSpeciesSlots,
  type SpeciesCardContent,
  type SpeciesListQuery,
} from '../model/admin-types';

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT';
  body?: unknown;
  token?: string | null;
  signal?: AbortSignal;
  timeoutMs?: number;
};

type RawResponse = { status: number; data: unknown };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function parseAdminIdentity(data: unknown): AdminIdentity {
  if (!isRecord(data)) {
    throw new AdminError('invalid_response', 'The API returned an unexpected admin identity.');
  }
  const { id, email, role } = data;
  if (
    !isFiniteNumber(id) || !Number.isInteger(id) || id <= 0 ||
    typeof email !== 'string' || !email ||
    role !== 'admin'
  ) {
    throw new AdminError('invalid_response', 'The API returned an unexpected admin identity.');
  }
  return { id, email, role: 'admin' };
}

export function parseAdminSession(data: unknown): AdminSession {
  if (!isRecord(data)) {
    throw new AdminError('invalid_response', 'The API returned an unexpected admin login response.');
  }
  const { session_token, expires_at, admin } = data;
  if (
    typeof session_token !== 'string' || !session_token ||
    !isFiniteNumber(expires_at) || expires_at <= 0
  ) {
    throw new AdminError('invalid_response', 'The API returned an unexpected admin login response.');
  }
  return {
    token: session_token,
    expiresAt: expires_at,
    admin: parseAdminIdentity(admin),
  };
}

function parseSlotContent(raw: unknown): SpeciesCardContent | null {
  if (raw === null) return null;
  if (!isRecord(raw)) {
    throw new AdminError('invalid_response', 'The API returned an unexpected species card slot.');
  }
  const { common_name, scientific_name, description, habitat, coexistence } = raw;
  if (
    typeof common_name !== 'string' ||
    typeof scientific_name !== 'string' ||
    typeof description !== 'string' ||
    typeof habitat !== 'string' ||
    typeof coexistence !== 'string'
  ) {
    throw new AdminError('invalid_response', 'The API returned an unexpected species card slot.');
  }
  return {
    commonName: common_name,
    scientificName: scientific_name,
    description,
    habitat,
    coexistence,
  };
}

export function parseAdminSlot(data: unknown): AdminSpeciesSlot {
  if (!isRecord(data) || !isSpeciesLabel(data.label)) {
    throw new AdminError('invalid_response', 'The API returned an unexpected species card slot.');
  }
  const { label, venomous, art_index, updated_at, content } = data;
  if (
    typeof venomous !== 'boolean' ||
    !isFiniteNumber(art_index) || !Number.isInteger(art_index) || art_index < 0 || art_index > 5 ||
    (updated_at !== null && !isFiniteNumber(updated_at))
  ) {
    throw new AdminError('invalid_response', 'The API returned an unexpected species card slot.');
  }
  return {
    label,
    venomous,
    artIndex: art_index as 0 | 1 | 2 | 3 | 4 | 5,
    updatedAt: updated_at,
    content: parseSlotContent(content),
  };
}

export function parseAdminSlots(data: unknown): PaginatedAdminSpeciesSlots {
  if (!isRecord(data) || !Array.isArray(data.cards)) {
    throw new AdminError('invalid_response', 'The API returned an unexpected species-cards list.');
  }
  const cards = data.cards.map(parseAdminSlot);
  const total = isFiniteNumber(data.total) && Number.isInteger(data.total) ? data.total : cards.length;
  const page = isFiniteNumber(data.page) && Number.isInteger(data.page) ? data.page : 1;
  const perPage = isFiniteNumber(data.per_page) && Number.isInteger(data.per_page) ? data.per_page : 6;
  const totalPages =
    isFiniteNumber(data.total_pages) && Number.isInteger(data.total_pages)
      ? data.total_pages
      : total > 0
        ? Math.ceil(total / perPage)
        : 0;
  return { cards, total, page, perPage, totalPages };
}

function errorFromStatus(status: number, data: unknown): AdminError {
  const apiMessage =
    isRecord(data) && typeof data.message === 'string' && data.message
      ? data.message
      : `Request failed with HTTP ${status}.`;
  const apiCode = isRecord(data) && typeof data.error === 'string' ? data.error : '';

  if (status === 401) {
    if (apiCode === 'invalid_credentials') {
      return new AdminError('invalid_credentials', apiMessage, 401);
    }
    return new AdminError('invalid_token', apiMessage, 401);
  }
  if (status === 403) {
    return new AdminError('forbidden', apiMessage, 403);
  }
  if (status === 429) {
    return new AdminError('too_many_requests', apiMessage, 429);
  }
  if (status === 400) {
    return new AdminError('validation_error', apiMessage, 400);
  }
  return new AdminError('server_error', apiMessage, status);
}

async function sendAdminJson(baseUrl: string, path: string, options: RequestOptions = {}): Promise<RawResponse> {
  const config = getApiConfig(baseUrl);
  if (!config.ok) throw new AdminError('invalid_config', config.error);

  const { method = 'GET', body, token, signal, timeoutMs = 10_000 } = options;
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
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${config.baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: controller.signal,
    });

    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      if (!response.ok) {
        throw new AdminError('server_error', `Request failed with HTTP ${response.status}.`, response.status);
      }
      throw new AdminError('invalid_response', 'The API returned invalid JSON.');
    }

    return { status: response.status, data };
  } catch (error) {
    if (signal?.aborted) throw signal.reason;
    if (timedOut) throw new AdminError('timeout', 'The request timed out. Please try again.');
    if (error instanceof AdminError) throw error;
    if (error instanceof TypeError) {
      throw new AdminError('network_error', 'Could not reach the API. Check your connection and try again.');
    }
    throw new AdminError('network_error', 'The admin request failed.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

export function createAdminClient(baseUrl: string) {
  function expectOk(response: RawResponse): unknown {
    if (response.status >= 200 && response.status < 300) return response.data;
    throw errorFromStatus(response.status, response.data);
  }

  async function login(input: AdminLoginInput): Promise<AdminSession> {
    const data = expectOk(
      await sendAdminJson(baseUrl, '/admin/auth/login', {
        method: 'POST',
        body: { email: input.email.trim(), password: input.password },
      }),
    );
    return parseAdminSession(data);
  }

  async function getMe(token: string | null, signal?: AbortSignal): Promise<AdminIdentity> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    const data = expectOk(
      await sendAdminJson(baseUrl, '/admin/auth/me', {
        method: 'GET',
        token,
        signal,
      }),
    );
    return parseAdminIdentity(data);
  }

  async function logout(token: string | null): Promise<void> {
    if (!token) return;
    expectOk(
      await sendAdminJson(baseUrl, '/admin/auth/logout', {
        method: 'POST',
        token,
      }),
    );
  }

  async function getSpeciesCards(
    token: string | null,
    query: SpeciesListQuery = {},
    signal?: AbortSignal,
  ): Promise<PaginatedAdminSpeciesSlots> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    const qs = buildSpeciesQueryString(query);
    const data = expectOk(
      await sendAdminJson(baseUrl, `/admin/species-cards${qs}`, {
        method: 'GET',
        token,
        signal,
      }),
    );
    return parseAdminSlots(data);
  }

  async function updateSpeciesCard(
    token: string | null,
    label: SpeciesLabel,
    content: SpeciesCardContent,
    signal?: AbortSignal,
  ): Promise<AdminSpeciesSlot> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    const data = expectOk(
      await sendAdminJson(baseUrl, `/admin/species-cards/${label}`, {
        method: 'PUT',
        token,
        signal,
        body: {
          common_name: content.commonName,
          scientific_name: content.scientificName,
          description: content.description,
          habitat: content.habitat,
          coexistence: content.coexistence,
        },
      }),
    );
    return parseAdminSlot(data);
  }

  return { login, getMe, logout, getSpeciesCards, updateSpeciesCard };
}

export const adminClient = createAdminClient(import.meta.env.VITE_API_BASE_URL ?? '');
