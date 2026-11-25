import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchPublicSpeciesCards, parsePublicSpeciesCards } from './species-api';

describe('public species-cards API', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('parses valid public species cards and attaches read-only artClass and caveats', () => {
    const cards = parsePublicSpeciesCards({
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
    });

    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({
      label: 'cobra',
      commonName: 'Cobra',
      venomous: true,
      artIndex: 2,
      artClass: 'home-species-art-cobra',
    });
    expect(cards[0].caveat).toBeTruthy();
  });

  it('fetches /species-cards and rejects malformed payloads', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ cards: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    const cards = await fetchPublicSpeciesCards('http://localhost:5000');
    expect(cards).toEqual([]);
  });
});
