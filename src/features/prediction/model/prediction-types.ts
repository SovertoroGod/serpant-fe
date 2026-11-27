import { isSpeciesLabel, type SpeciesLabel } from '@/features/home/data/species';
import { translate, type Language } from '@/shared/i18n/i18n';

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
  /** Set only when a signed-in prediction was stored in the user's history. */
  historyId?: number;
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
export function validateImageFile(
  file: { size: number; type: string },
  language: Language = 'en',
): string | null {
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return translate(language, 'validation.emptyFile');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return translate(language, 'validation.fileTooLarge');
  }
  const type = file.type.trim().toLowerCase();
  if (type && !(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(type)) {
    return translate(language, 'validation.unsupportedType');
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

  // Optional metadata; a malformed value must not invalidate the prediction.
  const history_id = data.history_id;
  const historyId =
    typeof history_id === 'number' && Number.isInteger(history_id) && history_id > 0
      ? history_id
      : undefined;

  return {
    modelId: model_id.trim(),
    status,
    predictedClass: predicted_class,
    confidence,
    threshold,
    ...(historyId === undefined ? {} : { historyId }),
  };
}
