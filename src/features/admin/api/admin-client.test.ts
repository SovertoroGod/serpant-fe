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

describe('admin preprocessing client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const client = createAdminClient('http://localhost:5000');

  it('parses preprocessing options', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        jsonResponse({
          dataset_available: true,
          dataset_label: 'dataset-clean',
          splits: [{ id: 'valid', classes: [{ name: 'cobra', count: 24 }] }],
        }),
      ),
    );

    const options = await client.getPreprocessingOptions('tok');
    expect(options.datasetAvailable).toBe(true);
    expect(options.datasetLabel).toBe('dataset-clean');
    expect(options.splits[0]?.classes[0]).toEqual({ name: 'cobra', count: 24 });
  });

  it('parses one preprocessing sample with stages and augmentation', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        jsonResponse({
          run_id: 'mobilenetv2-clean',
          split: 'valid',
          class_name: 'cobra',
          index: 0,
          available_count: 24,
          file_name: 'abc.jpg',
          dataset_label: 'dataset-clean',
          source: {
            format: 'JPEG',
            bytes: 1024,
            width: 640,
            height: 480,
            exif_orientation: 1,
            exif_transposed: false,
          },
          image_size: [224, 224],
          rescaling: 'x / 127.5 - 1',
          stages: [
            {
              id: 'source',
              image: 'data:image/jpeg;base64,AAAA',
              width: 224,
              height: 168,
              note: 'as stored',
            },
          ],
          pixel_stats: {
            model_input: { min: 0, max: 255, mean: 120, std: 40 },
            rescaled: { min: -1, max: 1, mean: -0.05, std: 0.3 },
          },
          augmentation: {
            training_only: true,
            approximate: true,
            parameters: {
              rotation_range: 20,
              width_shift_range: 0.1,
              height_shift_range: 0.1,
              horizontal_flip: true,
            },
            samples: [
              {
                id: 'flip',
                image: 'data:image/jpeg;base64,BBBB',
                width: 224,
                height: 168,
                label: 'flip',
              },
            ],
          },
        }),
      ),
    );

    const sample = await client.getPreprocessingSample('tok', {
      split: 'valid',
      className: 'cobra',
      index: 0,
    });
    expect(sample.className).toBe('cobra');
    expect(sample.imageSize).toEqual([224, 224]);
    expect(sample.stages).toHaveLength(1);
    expect(sample.augmentation.parameters.horizontalFlip).toBe(true);
    expect(sample.augmentation.samples[0]?.id).toBe('flip');
    expect(sample.pixelStats.rescaled.min).toBe(-1);
  });

  it('maps a missing dataset to a dedicated error code', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        jsonResponse(
          { error: 'dataset_unavailable', message: 'The dataset is not available.' },
          404,
        ),
      ),
    );
    await expect(client.getPreprocessingOptions('tok')).rejects.toMatchObject({
      code: 'dataset_unavailable',
    });
  });

  it('rejects malformed preprocessing payloads', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse({ nope: true })));
    await expect(
      client.getPreprocessingSample('tok', { split: 'valid', className: 'cobra', index: 0 }),
    ).rejects.toMatchObject({ code: 'invalid_response' });
  });
});
