import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchPublicSpeciesCards, parsePublicSpeciesCards } from './species-api';

describe('public species-cards API', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('parses valid paginated public species cards and attaches read-only artClass and caveats', () => {
    const result = parsePublicSpeciesCards({
      cards: [
        {
          label: 'cobra',
          common_name: 'Cobra',
          scientific_name: 'Naja spp.',
          description: 'Hooded venomous snake.',
          habitat: 'Forests and grasslands.',
          coexistence: 'Keep away.',
          venomous: true,
          art_index: 2,
          updated_at: 1_700_000_000,
        },
      ],
      total: 6,
      page: 1,
      per_page: 6,
      total_pages: 1,
    });

    expect(result.cards).toHaveLength(1);
    expect(result.total).toBe(6);
    expect(result.page).toBe(1);
    expect(result.perPage).toBe(6);
    expect(result.totalPages).toBe(1);
    expect(result.cards[0]).toMatchObject({
      label: 'cobra',
      commonName: 'Cobra',
      venomous: true,
      artIndex: 2,
      artClass: 'home-species-art-cobra',
    });
    expect(result.cards[0].caveat).toBeTruthy();
  });

  it('fetches /species-cards with query params and returns paginated result', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({ cards: [], total: 0, page: 1, per_page: 6, total_pages: 0 }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          },
        ),
      ),
    );

    const result = await fetchPublicSpeciesCards('http://localhost:5000', {
      query: { q: 'python', venomous: 'non-venomous', page: 1, perPage: 6 },
    });
    expect(result.cards).toEqual([]);
    expect(result.total).toBe(0);

    const fetchMock = vi.mocked(fetch);
    const calledUrl = fetchMock.mock.calls[0][0] as string;
    expect(calledUrl).toContain('q=python');
    expect(calledUrl).toContain('venomous=non-venomous');
  });
});
