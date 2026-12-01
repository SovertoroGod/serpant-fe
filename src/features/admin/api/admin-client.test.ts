import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAdminClient } from './admin-client';
import { AdminError, safeAdminRedirectPath } from '../model/admin-types';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('safeAdminRedirectPath', () => {
  it('accepts recognized admin routes only', () => {
    expect(safeAdminRedirectPath('/admin')).toBe('/admin');
    expect(safeAdminRedirectPath('/admin/snakes')).toBe('/admin/snakes');
    expect(safeAdminRedirectPath('/admin/users')).toBe('/admin/users');
    expect(safeAdminRedirectPath('/admin/snakes/cobra')).toBe('/admin/snakes/cobra');
    expect(safeAdminRedirectPath('/admin/snakes/unknown')).toBeUndefined();
    expect(safeAdminRedirectPath('/account')).toBeUndefined();
    expect(safeAdminRedirectPath('//evil.example')).toBeUndefined();
    expect(safeAdminRedirectPath('/admin/snakes?foo=1')).toBeUndefined();
  });
});

describe('adminClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const client = createAdminClient('http://localhost:5000');

  it('parses login session and verifies /admin/auth/me', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        session_token: 'tok-123',
        expires_at: 1_900_000_000,
        admin: { id: 1, email: 'admin@example.com', role: 'admin' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const session = await client.login({ email: 'admin@example.com', password: 'secret' });
    expect(session.token).toBe('tok-123');
    expect(session.admin).toEqual({ id: 1, email: 'admin@example.com', role: 'admin' });
  });

  it('maps 401, 403, 429, and 400 into structured AdminError codes', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'invalid_credentials', message: 'Invalid email or password.' }, 401))
      .mockResolvedValueOnce(jsonResponse({ error: 'forbidden', message: 'Admin access is inactive.' }, 403))
      .mockResolvedValueOnce(jsonResponse({ error: 'too_many_requests', message: 'Too many attempts.' }, 429))
      .mockResolvedValueOnce(jsonResponse({ error: 'blank_field', message: 'common_name must not be blank.' }, 400));
    vi.stubGlobal('fetch', fetchMock);

    await expect(client.login({ email: 'a@b.com', password: 'bad' })).rejects.toMatchObject({
      name: 'AdminError',
      code: 'invalid_credentials',
      status: 401,
    });
    await expect(client.getMe('tok')).rejects.toMatchObject({ code: 'forbidden', status: 403 });
    await expect(client.login({ email: 'a@b.com', password: 'bad' })).rejects.toMatchObject({
      code: 'too_many_requests',
      status: 429,
    });
    await expect(
      client.updateSpeciesCard('tok', 'cobra', {
        commonName: '',
        scientificName: 'Naja spp.',
        description: 'Desc',
        habitat: 'Hab',
        coexistence: 'Coex',
      }),
    ).rejects.toMatchObject({ code: 'validation_error', status: 400 });
  });

  it('requests the admin list with search and sorting parameters', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse({ admins: [], total: 0 }));
    vi.stubGlobal('fetch', fetchMock);

    await client.getAdmins('tok', {
      q: '  ops@example.com ',
      sort: 'email',
      order: 'desc',
      page: 2,
      perPage: 25,
    });

    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://localhost:5000/admin/admins?q=ops%40example.com&sort=email&order=desc&page=2&per_page=25',
    );
  });

  it('requests the user list with search and sorting and parses accounts', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      jsonResponse({
        users: [
          {
            id: 7,
            email: 'a@b.com',
            display_name: 'Ann',
            provider: 'local',
            is_admin: false,
            created_at: 1_700_000_000,
          },
        ],
        total: 1,
        page: 1,
        per_page: 10,
        total_pages: 1,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await client.getUsers('tok', {
      q: ' Ann ',
      provider: 'google',
      sort: 'display_name',
      order: 'desc',
      page: 1,
      perPage: 10,
    });

    expect(fetchMock.mock.calls[0][0]).toBe(
      'http://localhost:5000/admin/users?q=Ann&provider=google&sort=display_name&order=desc&page=1&per_page=10',
    );
    expect(result.users[0]).toEqual({
      id: 7,
      email: 'a@b.com',
      displayName: 'Ann',
      provider: 'local',
      isAdmin: false,
      createdAt: 1_700_000_000,
    });
    expect(result.totalPages).toBe(1);
    expect(result.perPage).toBe(10);
  });

  it('parses paginated admin species card slots including null content', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        jsonResponse({
          cards: [
            {
              label: 'cobra',
              venomous: true,
              art_index: 2,
              updated_at: null,
              content: null,
            },
          ],
          total: 6,
          page: 1,
          per_page: 6,
          total_pages: 1,
        }),
      ),
    );

    const result = await client.getSpeciesCards('tok');
    expect(result.cards).toEqual([
      {
        label: 'cobra',
        venomous: true,
        artIndex: 2,
        updatedAt: null,
        content: null,
      },
    ]);
    expect(result.total).toBe(6);
    expect(result.page).toBe(1);
    expect(result.totalPages).toBe(1);
  });

  it('throws AdminError when logout server revocation fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new TypeError('Network error')));
    await expect(client.logout('tok')).rejects.toBeInstanceOf(AdminError);
  });
});
