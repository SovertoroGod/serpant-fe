import { describe, expect, it } from 'vitest';
import { MAX_UPLOAD_BYTES, parsePredictionResult, validateImageFile } from './prediction-types';

const body = {
  model_id: 'mobilenetv2-clean',
  status: 'accepted',
  predicted_class: 'cobra',
  confidence: 0.91,
  threshold: 0.4586234390735627,
};

describe('parsePredictionResult', () => {
  it('maps an accepted named category', () => {
    expect(parsePredictionResult(body)).toEqual({
      modelId: 'mobilenetv2-clean',
      status: 'accepted',
      predictedClass: 'cobra',
      confidence: 0.91,
      threshold: 0.4586234390735627,
    });
  });

  it('accepts the unknown category', () => {
    const result = parsePredictionResult({ ...body, predicted_class: 'unknown' });
    expect(result.predictedClass).toBe('unknown');
  });

  it('requires rejected results to have no class', () => {
    const rejected = parsePredictionResult({
      ...body,
      status: 'rejected',
      predicted_class: null,
      confidence: 0.12,
    });
    expect(rejected.predictedClass).toBeNull();

    expect(() =>
      parsePredictionResult({ ...body, status: 'rejected', confidence: 0.12 }),
    ).toThrowError(expect.objectContaining({ code: 'invalid_response' }));
  });

  it('rejects unknown class names', () => {
    expect(() => parsePredictionResult({ ...body, predicted_class: 'king_cobra' })).toThrowError(
      expect.objectContaining({ code: 'invalid_response' }),
    );
  });

  it('rejects an accepted result below the threshold', () => {
    expect(() => parsePredictionResult({ ...body, confidence: 0.2 })).toThrowError(
      expect.objectContaining({ code: 'invalid_response' }),
    );
  });

  it('rejects scores outside the probability range and non-numeric fields', () => {
    for (const patch of [
      { confidence: 1.4 },
      { confidence: Number.NaN },
      { threshold: -1 },
      { model_id: '  ' },
      { status: 'maybe' },
      { status: 'accepted', predicted_class: null },
    ]) {
      expect(() => parsePredictionResult({ ...body, ...patch })).toThrowError(
        expect.objectContaining({ code: 'invalid_response' }),
      );
    }
  });

  it('rejects non-object bodies', () => {
    for (const value of [null, 'ok', 42, []]) {
      expect(() => parsePredictionResult(value)).toThrowError(
        expect.objectContaining({ code: 'invalid_response' }),
      );
    }
  });
});

describe('validateImageFile', () => {
  it('accepts a normal JPEG or PNG', () => {
    expect(validateImageFile({ size: 1024, type: 'image/jpeg' })).toBeNull();
    expect(validateImageFile({ size: 1024, type: 'image/png' })).toBeNull();
  });

  it('allows an empty browser MIME type for the server to decide', () => {
    expect(validateImageFile({ size: 1024, type: '' })).toBeNull();
  });

  it('rejects empty and oversized files', () => {
    expect(validateImageFile({ size: 0, type: 'image/png' })).toMatch(/empty/i);
    expect(validateImageFile({ size: MAX_UPLOAD_BYTES + 1, type: 'image/png' })).toMatch(
      /smaller than 7 MiB/i,
    );
  });

  it('rejects unsupported formats early', () => {
    expect(validateImageFile({ size: 1024, type: 'image/svg+xml' })).toMatch(/JPEG or PNG/i);
    expect(validateImageFile({ size: 1024, type: 'image/gif' })).toMatch(/JPEG or PNG/i);
  });
});
