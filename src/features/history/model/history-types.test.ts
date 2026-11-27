import { describe, expect, it } from 'vitest';
import { parseHistoryList } from './history-types';

const accepted = {
  id: 7,
  model_id: 'mobilenetv2-clean',
  status: 'accepted',
  predicted_class: 'cobra',
  confidence: 0.91,
  threshold: 0.4586234390735627,
  image_url: '/history/7/image',
  created_at: 1_700_000_000.5,
};

describe('parseHistoryList', () => {
  it('maps a stored accepted prediction', () => {
    expect(parseHistoryList({ items: [accepted] })).toEqual([
      {
        id: 7,
        modelId: 'mobilenetv2-clean',
        status: 'accepted',
        predictedClass: 'cobra',
        confidence: 0.91,
        threshold: 0.4586234390735627,
        imageUrl: '/history/7/image',
        createdAt: 1_700_000_000.5,
      },
    ]);
  });

  it('accepts rejected and unknown outcomes', () => {
    const rejected = parseHistoryList({
      items: [{ ...accepted, status: 'rejected', predicted_class: null, confidence: 0.1 }],
    });
    expect(rejected[0].predictedClass).toBeNull();

    const unknown = parseHistoryList({ items: [{ ...accepted, predicted_class: 'unknown' }] });
    expect(unknown[0].predictedClass).toBe('unknown');
  });

  it('rejects malformed payloads and unsafe image paths', () => {
    for (const data of [
      null,
      {},
      { items: 'nope' },
      { items: [{ ...accepted, id: 0 }] },
      { items: [{ ...accepted, status: 'maybe' }] },
      { items: [{ ...accepted, predicted_class: null }] },
      { items: [{ ...accepted, confidence: 0.2 }] },
      { items: [{ ...accepted, image_url: 'https://evil.example/photo.png' }] },
      { items: [{ ...accepted, image_url: '/history/../secret' }] },
    ]) {
      expect(() => parseHistoryList(data)).toThrowError(
        expect.objectContaining({ name: 'HistoryError', code: 'invalid_response' }),
      );
    }
  });
});
