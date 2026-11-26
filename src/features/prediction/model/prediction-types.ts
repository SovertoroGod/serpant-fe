import { isSpeciesLabel, type SpeciesLabel } from '@/features/home/data/species';

export const MAX_UPLOAD_BYTES = 7 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png'] as const;

export type PredictionStatus = 'accepted' | 'rejected';

export type PredictedClass = SpeciesLabel | 'unknown';

export interface PredictionResult {
  modelId: string;
  status: PredictionStatus;
  predictedClass: PredictedClass | null;
  confidence: number;
  threshold: number;
}

export type PredictionErrorCode =
  | 'invalid_file'
  | 'invalid_image'
  | 'unsupported_type'
  | 'file_too_large'
  | 'image_too_large'
  | 'model_unavailable'
  | 'prediction_busy'
  | 'timeout'
  | 'network_error'
  | 'invalid_response'
  | 'server_error';

export class PredictionError extends Error {
  readonly code: PredictionErrorCode;
  readonly status?: number;

  constructor(code: PredictionErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'PredictionError';
    this.code = code;
    this.status = status;
  }
}

export function isPredictionError(error: unknown): error is PredictionError {
  return error instanceof PredictionError;
}

/** Early, user-facing validation. The server still makes the final decision. */
export function validateImageFile(file: { size: number; type: string }): string | null {
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return 'That file is empty. Choose a JPEG or PNG photo.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'Choose a photo smaller than 7 MiB.';
  }
  const type = file.type.trim().toLowerCase();
  if (type && !(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(type)) {
    return 'Choose a JPEG or PNG photo. Other formats are not supported.';
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function invalidResponse(): PredictionError {
  return new PredictionError(
    'invalid_response',
    'The prediction service returned an unexpected response.',
  );
}

/**
 * Validates the prediction contract at runtime. A TypeScript cast is not
 * enough: a rejected or malformed body must never be shown as a named species.
 */
export function parsePredictionResult(data: unknown): PredictionResult {
  if (!isRecord(data)) throw invalidResponse();

  const { model_id, status, predicted_class, confidence, threshold } = data;
  if (typeof model_id !== 'string' || !model_id.trim()) throw invalidResponse();
  if (status !== 'accepted' && status !== 'rejected') throw invalidResponse();
  if (typeof confidence !== 'number' || !Number.isFinite(confidence)) throw invalidResponse();
  if (confidence < 0 || confidence > 1) throw invalidResponse();
  if (typeof threshold !== 'number' || !Number.isFinite(threshold)) throw invalidResponse();
  if (threshold < 0 || threshold > 1) throw invalidResponse();

  if (status === 'rejected') {
    if (predicted_class !== null) throw invalidResponse();
    return {
      modelId: model_id.trim(),
      status,
      predictedClass: null,
      confidence,
      threshold,
    };
  }

  if (predicted_class !== 'unknown' && !isSpeciesLabel(predicted_class)) {
    throw invalidResponse();
  }
  if (confidence < threshold) throw invalidResponse();

  return {
    modelId: model_id.trim(),
    status,
    predictedClass: predicted_class,
    confidence,
    threshold,
  };
}
