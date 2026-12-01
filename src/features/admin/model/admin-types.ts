import { isSpeciesLabel, type SpeciesLabel } from '@/features/home/data/species';

export interface AdminIdentity {
  id: number;
  email: string;
  role: 'admin';
}

export interface AdminSession {
  token: string;
  expiresAt: number;
  admin: AdminIdentity;
}

export interface AdminLoginInput {
  email: string;
  password: string;
}

export interface AdminAccount {
  id: number;
  email: string;
  isActive: boolean;
  createdAt: number;
}

export type AdminAccountSortField = 'id' | 'email' | 'is_active' | 'created_at';

export type AdminSortOrder = 'asc' | 'desc';

export interface AdminAccountsQuery {
  q?: string;
  sort?: AdminAccountSortField;
  order?: AdminSortOrder;
  page?: number;
  perPage?: number;
}

export interface AdminAccountsResult {
  admins: AdminAccount[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}

export interface AdminUser {
  id: number;
  email: string;
  displayName: string;
  provider: string;
  isAdmin: boolean;
  createdAt: number;
}

export type AdminUserSortField = 'id' | 'email' | 'display_name' | 'provider' | 'created_at';

export type AdminUserProviderFilter = 'all' | 'local' | 'google' | 'github';

export interface AdminUsersQuery {
  q?: string;
  provider?: AdminUserProviderFilter;
  sort?: AdminUserSortField;
  order?: AdminSortOrder;
  page?: number;
  perPage?: number;
}

export interface AdminUsersResult {
  users: AdminUser[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}

export interface AdminUserCreateInput {
  email: string;
  password: string;
  displayName?: string;
}

export interface AdminUserUpdateInput {
  email?: string;
  password?: string;
  displayName?: string;
}

export interface AdminAccountCreateInput {
  email: string;
  password: string;
}

export interface AdminAccountUpdateInput {
  email?: string;
  password?: string;
  isActive?: boolean;
}

export interface SpeciesCardContent {
  commonName: string;
  scientificName: string;
  description: string;
  habitat: string;
  coexistence: string;
}

export interface AdminSpeciesSlot {
  label: SpeciesLabel;
  venomous: boolean;
  artIndex: 0 | 1 | 2 | 3 | 4 | 5;
  updatedAt: number | null;
  content: SpeciesCardContent | null;
}

export type VenomFilter = 'all' | 'venomous' | 'non-venomous';

export type SpeciesListViewMode = 'card' | 'table';

export interface SpeciesListQuery {
  q?: string;
  name?: string;
  venomous?: VenomFilter;
  page?: number;
  perPage?: number;
}

export interface PaginatedAdminSpeciesSlots {
  cards: AdminSpeciesSlot[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}

export const CARD_FIELD_LIMITS = {
  commonName: 100,
  scientificName: 160,
  description: 2000,
  habitat: 1000,
  coexistence: 1500,
} as const;

export interface ModelClassInsight {
  name: string;
  index: number;
  trainCount: number;
  validCount: number;
  classWeight: number | null;
  precision: number | null;
  recall: number | null;
  f1: number | null;
  support: number;
  rejected: number;
}

export interface ModelFineTuning {
  epochs: number;
  requestedLayers: number;
  selectedLayers: string[];
  learningRate: number | null;
  batchNormalizationFrozen: boolean;
}

export interface ModelReloadParity {
  verified: boolean;
  samples: number;
  maxAbsoluteError: number | null;
}

export interface ModelThreshold {
  value: number | null;
  source: string | null;
  objective: string | null;
  utility: number | null;
}

export interface ModelPreprocessing {
  imageSize: [number, number] | null;
  colorMode: string | null;
  dtype: string | null;
  inputRange: [number, number] | null;
  exifTranspose: boolean;
  resize: string | null;
  rescaling: string | null;
  augmentation: string | null;
}

export interface ModelBundle {
  runId: string;
  model: string | null;
  createdAt: string | null;
  seed: number | null;
  bestStage: string | null;
  bestValidationLoss: number | null;
  stageValidationLosses: Record<string, number>;
  initialWeights: string | null;
  fineTuning: ModelFineTuning | null;
  versions: Record<string, string>;
  platform: string | null;
  modelSha256: string | null;
  dataReviewed: boolean | null;
  testUsed: boolean | null;
  selectionSplit: string | null;
  reloadParity: ModelReloadParity | null;
}

export interface ModelDataset {
  trainTotal: number;
  validTotal: number;
  trainCounts: Record<string, number>;
  validCounts: Record<string, number>;
}

export interface ModelEvaluation {
  split: string | null;
  samples: number;
  accuracy: number | null;
  macroF1: number | null;
  accepted: number;
  rejected: number;
  coverage: number | null;
  acceptedAccuracy: number | null;
  metricScope: string | null;
  rejectionSemantics: string | null;
  confusionMatrix: number[][];
  confusionMatrixAxes: string[];
  selectiveConfusionMatrix: number[][];
  selectiveColumns: string[];
}

export interface ModelInsights {
  bundle: ModelBundle;
  preprocessing: ModelPreprocessing;
  dataset: ModelDataset;
  threshold: ModelThreshold;
  classes: ModelClassInsight[];
  evaluation: ModelEvaluation | null;
}

export interface PreprocessingClassOption {
  name: string;
  count: number;
}

export interface PreprocessingSplit {
  id: string;
  classes: PreprocessingClassOption[];
}

export interface PreprocessingOptions {
  datasetAvailable: boolean;
  datasetLabel: string;
  splits: PreprocessingSplit[];
}

export interface PreprocessingStage {
  id: string;
  image: string;
  width: number;
  height: number;
  note: string;
}

export interface PixelStats {
  min: number;
  max: number;
  mean: number;
  std: number;
}

export interface AugmentationPreview {
  id: string;
  image: string;
  width: number;
  height: number;
  label: string;
}

export interface AugmentationInfo {
  trainingOnly: boolean;
  approximate: boolean;
  parameters: {
    rotationRange: number | null;
    widthShiftRange: number | null;
    heightShiftRange: number | null;
    horizontalFlip: boolean;
  };
  samples: AugmentationPreview[];
}

export interface PreprocessingSource {
  format: string | null;
  bytes: number;
  width: number;
  height: number;
  exifOrientation: number;
  exifTransposed: boolean;
}

export interface PreprocessingSample {
  runId: string;
  split: string;
  className: string;
  index: number;
  availableCount: number;
  fileName: string;
  datasetLabel: string;
  source: PreprocessingSource;
  imageSize: [number, number];
  rescaling: string;
  stages: PreprocessingStage[];
  pixelStats: { modelInput: PixelStats; rescaled: PixelStats };
  augmentation: AugmentationInfo;
}

export interface PreprocessingSelection {
  split: string;
  className: string;
  index: number;
}

export type AdminErrorCode =
  | 'invalid_config'
  | 'network_error'
  | 'timeout'
  | 'invalid_response'
  | 'invalid_credentials'
  | 'too_many_requests'
  | 'missing_token'
  | 'invalid_token'
  | 'forbidden'
  | 'validation_error'
  | 'server_error'
  | 'dataset_unavailable'
  | 'invalid_sample';

export class AdminError extends Error {
  readonly code: AdminErrorCode;
  readonly status?: number;

  constructor(code: AdminErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'AdminError';
    this.code = code;
    this.status = status;
  }
}

export function isAdminError(error: unknown): error is AdminError {
  return error instanceof AdminError;
}

/**
 * Restricts admin post-login redirect targets to recognized admin routes.
 */
export function safeAdminRedirectPath(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed.startsWith('/admin') || trimmed.startsWith('//') || trimmed.includes('?') || trimmed.includes('#')) {
    return undefined;
  }
  if (
    trimmed === '/admin' ||
    trimmed === '/admin/snakes' ||
    trimmed === '/admin/admins' ||
    trimmed === '/admin/users' ||
    trimmed === '/admin/model' ||
    trimmed === '/admin/model/preprocessing' ||
    trimmed === '/admin/model/evaluation'
  ) {
    return trimmed;
  }
  if (trimmed.startsWith('/admin/snakes/')) {
    const label = trimmed.slice('/admin/snakes/'.length);
    return isSpeciesLabel(label) ? trimmed : undefined;
  }
  return undefined;
}
