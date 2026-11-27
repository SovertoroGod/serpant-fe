import { isSpeciesLabel } from '@/features/home/data/species';
import type {
  PredictedClass,
  PredictionStatus,
} from '@/features/prediction/model/prediction-types';

export type PredictionHistoryItem = {
  id: number;
  modelId: string;
  status: PredictionStatus;
  predictedClass: PredictedClass | null;
  confidence: number;
  threshold: number;
  /** API-relative path, fetched with the bearer token. */
  imageUrl: string;
  /** Unix seconds. */
  createdAt: number;
};

export type HistoryErrorCode =
  | 'missing_token'
  | 'invalid_token'
  | 'not_found'
  | 'invalid_config'
  | 'invalid_response'
  | 'timeout'
  | 'network_error'
  | 'server_error';

export class HistoryError extends Error {
  readonly code: HistoryErrorCode;
  readonly status: number;

  constructor(code: HistoryErrorCode, message: string, status = 0) {
    super(message);
    this.name = 'HistoryError';
    this.code = code;
    this.status = status;
  }
}

export function isHistoryError(value: unknown): value is HistoryError {
  return value instanceof HistoryError;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function invalidResponse(): HistoryError {
  return new HistoryError(
    'invalid_response',
    'The history service returned an unexpected response.',
  );
}

function parseItem(value: unknown): PredictionHistoryItem {
  if (!isRecord(value)) throw invalidResponse();

  const { id, model_id, status, predicted_class, confidence, threshold, image_url, created_at } =
    value;

  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) throw invalidResponse();
  if (typeof model_id !== 'string' || !model_id.trim()) throw invalidResponse();
  if (status !== 'accepted' && status !== 'rejected') throw invalidResponse();
  if (typeof confidence !== 'number' || !Number.isFinite(confidence)) throw invalidResponse();
  if (confidence < 0 || confidence > 1) throw invalidResponse();
  if (typeof threshold !== 'number' || !Number.isFinite(threshold)) throw invalidResponse();
  if (threshold < 0 || threshold > 1) throw invalidResponse();
  if (typeof created_at !== 'number' || !Number.isFinite(created_at) || created_at <= 0) {
    throw invalidResponse();
  }
  if (
    typeof image_url !== 'string' ||
    !image_url.startsWith('/') ||
    image_url.startsWith('//') ||
    image_url.includes('..')
  ) {
    throw invalidResponse();
  }

  if (status === 'rejected') {
    if (predicted_class !== null) throw invalidResponse();
  } else {
    if (predicted_class !== 'unknown' && !isSpeciesLabel(predicted_class)) {
      throw invalidResponse();
    }
    if (confidence < threshold) throw invalidResponse();
  }

  return {
    id,
    modelId: model_id.trim(),
    status,
    predictedClass: predicted_class,
    confidence,
    threshold,
    imageUrl: image_url,
    createdAt: created_at,
  };
}

export function parseHistoryList(data: unknown): PredictionHistoryItem[] {
  if (!isRecord(data) || !Array.isArray(data.items)) throw invalidResponse();
  return data.items.map(parseItem);
}
