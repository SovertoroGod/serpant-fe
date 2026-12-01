import { buildSpeciesQueryString } from '@/features/home/api/species-api';
import { isSpeciesLabel, type SpeciesLabel } from '@/features/home/data/species';
import { getApiConfig } from '@/shared/api/config';
import {
  AdminError,
  type AdminAccount,
  type AdminAccountCreateInput,
  type AdminAccountUpdateInput,
  type AdminAccountsQuery,
  type AdminAccountsResult,
  type AdminIdentity,
  type AdminLoginInput,
  type AdminSession,
  type AdminSpeciesSlot,
  type AdminUser,
  type AdminUserCreateInput,
  type AdminUsersQuery,
  type AdminUsersResult,
  type AdminUserUpdateInput,
  type ModelClassInsight,
  type ModelEvaluation,
  type ModelFineTuning,
  type ModelInsights,
  type ModelReloadParity,
  type PaginatedAdminSpeciesSlots,
  type PixelStats,
  type PreprocessingOptions,
  type PreprocessingSample,
  type PreprocessingSelection,
  type PreprocessingStage,
  type AugmentationInfo,
  type SpeciesCardContent,
  type SpeciesListQuery,
} from '../model/admin-types';

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string | null;
  signal?: AbortSignal;
  timeoutMs?: number;
};

type RawResponse = { status: number; data: unknown };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function parseAdminIdentity(data: unknown): AdminIdentity {
  if (!isRecord(data)) {
    throw new AdminError('invalid_response', 'The API returned an unexpected admin identity.');
  }
  const { id, email, role } = data;
  if (
    !isFiniteNumber(id) || !Number.isInteger(id) || id <= 0 ||
    typeof email !== 'string' || !email ||
    role !== 'admin'
  ) {
    throw new AdminError('invalid_response', 'The API returned an unexpected admin identity.');
  }
  return { id, email, role: 'admin' };
}

export function parseAdminSession(data: unknown): AdminSession {
  if (!isRecord(data)) {
    throw new AdminError('invalid_response', 'The API returned an unexpected admin login response.');
  }
  const { session_token, expires_at, admin } = data;
  if (
    typeof session_token !== 'string' || !session_token ||
    !isFiniteNumber(expires_at) || expires_at <= 0
  ) {
    throw new AdminError('invalid_response', 'The API returned an unexpected admin login response.');
  }
  return {
    token: session_token,
    expiresAt: expires_at,
    admin: parseAdminIdentity(admin),
  };
}

export function parseAdminAccount(data: unknown): AdminAccount {
  if (!isRecord(data)) {
    throw new AdminError('invalid_response', 'The API returned an unexpected admin account.');
  }
  const { id, email, is_active, created_at } = data;
  if (
    !isFiniteNumber(id) || !Number.isInteger(id) || id <= 0 ||
    typeof email !== 'string' || !email ||
    typeof is_active !== 'boolean' ||
    !isFiniteNumber(created_at)
  ) {
    throw new AdminError('invalid_response', 'The API returned an unexpected admin account.');
  }
  return { id, email, isActive: is_active, createdAt: created_at };
}

function parsePaginationFields(
  data: Record<string, unknown>,
  fallbackLength: number,
  defaultPerPage: number,
) {
  const total =
    isFiniteNumber(data.total) && Number.isInteger(data.total) ? data.total : fallbackLength;
  const page = isFiniteNumber(data.page) && Number.isInteger(data.page) ? data.page : 1;
  const perPage =
    isFiniteNumber(data.per_page) && Number.isInteger(data.per_page)
      ? data.per_page
      : defaultPerPage;
  const totalPages =
    isFiniteNumber(data.total_pages) && Number.isInteger(data.total_pages)
      ? data.total_pages
      : total > 0
        ? Math.ceil(total / perPage)
        : 0;
  return { total, page, perPage, totalPages };
}

export function parseAdminAccounts(data: unknown): AdminAccountsResult {
  if (!isRecord(data) || !Array.isArray(data.admins)) {
    throw new AdminError('invalid_response', 'The API returned an unexpected admin list.');
  }
  const admins = data.admins.map(parseAdminAccount);
  return { admins, ...parsePaginationFields(data, admins.length, 10) };
}

export function parseAdminUser(data: unknown): AdminUser {
  if (!isRecord(data)) {
    throw new AdminError('invalid_response', 'The API returned an unexpected user account.');
  }
  const { id, email, display_name, provider, is_admin, created_at } = data;
  if (
    !isFiniteNumber(id) || !Number.isInteger(id) || id <= 0 ||
    typeof email !== 'string' || !email ||
    typeof display_name !== 'string' ||
    typeof provider !== 'string' || !provider ||
    typeof is_admin !== 'boolean' ||
    !isFiniteNumber(created_at)
  ) {
    throw new AdminError('invalid_response', 'The API returned an unexpected user account.');
  }
  return { id, email, displayName: display_name, provider, isAdmin: is_admin, createdAt: created_at };
}

export function parseAdminUsers(data: unknown): AdminUsersResult {
  if (!isRecord(data) || !Array.isArray(data.users)) {
    throw new AdminError('invalid_response', 'The API returned an unexpected user list.');
  }
  const users = data.users.map(parseAdminUser);
  return { users, ...parsePaginationFields(data, users.length, 10) };
}

function parseSlotContent(raw: unknown): SpeciesCardContent | null {
  if (raw === null) return null;
  if (!isRecord(raw)) {
    throw new AdminError('invalid_response', 'The API returned an unexpected species card slot.');
  }
  const { common_name, scientific_name, description, habitat, coexistence } = raw;
  if (
    typeof common_name !== 'string' ||
    typeof scientific_name !== 'string' ||
    typeof description !== 'string' ||
    typeof habitat !== 'string' ||
    typeof coexistence !== 'string'
  ) {
    throw new AdminError('invalid_response', 'The API returned an unexpected species card slot.');
  }
  return {
    commonName: common_name,
    scientificName: scientific_name,
    description,
    habitat,
    coexistence,
  };
}

export function parseAdminSlot(data: unknown): AdminSpeciesSlot {
  if (!isRecord(data) || !isSpeciesLabel(data.label)) {
    throw new AdminError('invalid_response', 'The API returned an unexpected species card slot.');
  }
  const { label, venomous, art_index, updated_at, content } = data;
  if (
    typeof venomous !== 'boolean' ||
    !isFiniteNumber(art_index) || !Number.isInteger(art_index) || art_index < 0 || art_index > 5 ||
    (updated_at !== null && !isFiniteNumber(updated_at))
  ) {
    throw new AdminError('invalid_response', 'The API returned an unexpected species card slot.');
  }
  return {
    label,
    venomous,
    artIndex: art_index as 0 | 1 | 2 | 3 | 4 | 5,
    updatedAt: updated_at,
    content: parseSlotContent(content),
  };
}

export function parseAdminSlots(data: unknown): PaginatedAdminSpeciesSlots {
  if (!isRecord(data) || !Array.isArray(data.cards)) {
    throw new AdminError('invalid_response', 'The API returned an unexpected species-cards list.');
  }
  const cards = data.cards.map(parseAdminSlot);
  const total = isFiniteNumber(data.total) && Number.isInteger(data.total) ? data.total : cards.length;
  const page = isFiniteNumber(data.page) && Number.isInteger(data.page) ? data.page : 1;
  const perPage = isFiniteNumber(data.per_page) && Number.isInteger(data.per_page) ? data.per_page : 6;
  const totalPages =
    isFiniteNumber(data.total_pages) && Number.isInteger(data.total_pages)
      ? data.total_pages
      : total > 0
        ? Math.ceil(total / perPage)
        : 0;
  return { cards, total, page, perPage, totalPages };
}

function errorFromStatus(status: number, data: unknown): AdminError {
  const apiMessage =
    isRecord(data) && typeof data.message === 'string' && data.message
      ? data.message
      : `Request failed with HTTP ${status}.`;
  const apiCode = isRecord(data) && typeof data.error === 'string' ? data.error : '';

  // Dataset preview endpoints distinguish a missing dataset from a bad selection.
  if (apiCode === 'dataset_unavailable') {
    return new AdminError('dataset_unavailable', apiMessage, status);
  }
  if (apiCode === 'invalid_sample') {
    return new AdminError('invalid_sample', apiMessage, status);
  }

  if (status === 401) {
    if (apiCode === 'invalid_credentials') {
      return new AdminError('invalid_credentials', apiMessage, 401);
    }
    return new AdminError('invalid_token', apiMessage, 401);
  }
  if (status === 403) {
    return new AdminError('forbidden', apiMessage, 403);
  }
  if (status === 429) {
    return new AdminError('too_many_requests', apiMessage, 429);
  }
  if (status === 400) {
    return new AdminError('validation_error', apiMessage, 400);
  }
  return new AdminError('server_error', apiMessage, status);
}

async function sendAdminJson(baseUrl: string, path: string, options: RequestOptions = {}): Promise<RawResponse> {
  const config = getApiConfig(baseUrl);
  if (!config.ok) throw new AdminError('invalid_config', config.error);

  const { method = 'GET', body, token, signal, timeoutMs = 10_000 } = options;
  signal?.throwIfAborted();

  const controller = new AbortController();
  const cancel = () => controller.abort(signal?.reason);
  signal?.addEventListener('abort', cancel, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${config.baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: controller.signal,
    });

    let data: unknown = null;
    try {
      data = await response.json();
    } catch {
      if (!response.ok) {
        throw new AdminError('server_error', `Request failed with HTTP ${response.status}.`, response.status);
      }
      throw new AdminError('invalid_response', 'The API returned invalid JSON.');
    }

    return { status: response.status, data };
  } catch (error) {
    if (signal?.aborted) throw signal.reason;
    if (timedOut) throw new AdminError('timeout', 'The request timed out. Please try again.');
    if (error instanceof AdminError) throw error;
    if (error instanceof TypeError) {
      throw new AdminError('network_error', 'Could not reach the API. Check your connection and try again.');
    }
    throw new AdminError('network_error', 'The admin request failed.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

function optionalFiniteNumber(value: unknown): number | null {
  return isFiniteNumber(value) ? value : null;
}

function optionalString(value: unknown): string | null {
  return typeof value === 'string' && value ? value : null;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function numberMatrix(value: unknown): number[][] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((row): row is unknown[] => Array.isArray(row))
    .map((row) => row.filter(isFiniteNumber));
}

function optionalNumberTuple(value: unknown): [number, number] | null {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const [first, second] = value;
  return isFiniteNumber(first) && isFiniteNumber(second) ? [first, second] : null;
}

function numberRecord(value: unknown): Record<string, number> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, number] => isFiniteNumber(entry[1])),
  );
}

function stringRecord(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
}

function parseModelFineTuning(value: unknown): ModelFineTuning | null {
  if (!isRecord(value)) return null;
  return {
    epochs: isFiniteNumber(value.epochs) ? value.epochs : 0,
    requestedLayers: isFiniteNumber(value.requested_layers) ? value.requested_layers : 0,
    selectedLayers: stringList(value.selected_layers),
    learningRate: optionalFiniteNumber(value.learning_rate),
    batchNormalizationFrozen: value.batch_normalization_frozen === true,
  };
}

function parseModelReloadParity(value: unknown): ModelReloadParity | null {
  if (!isRecord(value)) return null;
  return {
    verified: value.verified === true,
    samples: isFiniteNumber(value.samples) ? value.samples : 0,
    maxAbsoluteError: optionalFiniteNumber(value.max_absolute_error),
  };
}

function parseModelClass(value: unknown): ModelClassInsight {
  if (!isRecord(value) || typeof value.name !== 'string' || !isFiniteNumber(value.index)) {
    throw new AdminError('invalid_response', 'The API returned an unexpected model class.');
  }
  return {
    name: value.name,
    index: value.index,
    trainCount: isFiniteNumber(value.train_count) ? value.train_count : 0,
    validCount: isFiniteNumber(value.valid_count) ? value.valid_count : 0,
    classWeight: optionalFiniteNumber(value.class_weight),
    precision: optionalFiniteNumber(value.precision),
    recall: optionalFiniteNumber(value.recall),
    f1: optionalFiniteNumber(value.f1),
    support: isFiniteNumber(value.support) ? value.support : 0,
    rejected: isFiniteNumber(value.rejected) ? value.rejected : 0,
  };
}

function parseModelEvaluation(value: unknown): ModelEvaluation | null {
  if (!isRecord(value)) return null;
  return {
    split: optionalString(value.split),
    samples: isFiniteNumber(value.samples) ? value.samples : 0,
    accuracy: optionalFiniteNumber(value.accuracy),
    macroF1: optionalFiniteNumber(value.macro_f1),
    accepted: isFiniteNumber(value.accepted) ? value.accepted : 0,
    rejected: isFiniteNumber(value.rejected) ? value.rejected : 0,
    coverage: optionalFiniteNumber(value.coverage),
    acceptedAccuracy: optionalFiniteNumber(value.accepted_accuracy),
    metricScope: optionalString(value.metric_scope),
    rejectionSemantics: optionalString(value.rejection_semantics),
    confusionMatrix: numberMatrix(value.confusion_matrix),
    confusionMatrixAxes: stringList(value.confusion_matrix_axes),
    selectiveConfusionMatrix: numberMatrix(value.selective_confusion_matrix),
    selectiveColumns: stringList(value.selective_columns),
  };
}

export function parseModelInsights(data: unknown): ModelInsights {
  if (!isRecord(data) || !isRecord(data.bundle) || !Array.isArray(data.classes)) {
    throw new AdminError('invalid_response', 'The API returned unexpected model insights.');
  }
  const bundle = data.bundle;
  if (typeof bundle.run_id !== 'string' || !bundle.run_id) {
    throw new AdminError('invalid_response', 'The API returned unexpected model insights.');
  }
  const preprocessing = isRecord(data.preprocessing) ? data.preprocessing : {};
  const dataset = isRecord(data.dataset) ? data.dataset : {};
  const counts = isRecord(dataset.counts) ? dataset.counts : {};
  const threshold = isRecord(data.threshold) ? data.threshold : {};

  return {
    bundle: {
      runId: bundle.run_id,
      model: optionalString(bundle.model),
      createdAt: optionalString(bundle.created_at),
      seed: optionalFiniteNumber(bundle.seed),
      bestStage: optionalString(bundle.best_stage),
      bestValidationLoss: optionalFiniteNumber(bundle.best_validation_loss),
      stageValidationLosses: numberRecord(bundle.stage_validation_losses),
      initialWeights: optionalString(bundle.initial_weights),
      fineTuning: parseModelFineTuning(bundle.fine_tuning),
      versions: stringRecord(bundle.versions),
      platform: optionalString(bundle.platform),
      modelSha256: optionalString(bundle.model_sha256),
      dataReviewed: typeof bundle.data_reviewed === 'boolean' ? bundle.data_reviewed : null,
      testUsed: typeof bundle.test_used === 'boolean' ? bundle.test_used : null,
      selectionSplit: optionalString(bundle.selection_split),
      reloadParity: parseModelReloadParity(bundle.reload_parity),
    },
    preprocessing: {
      imageSize: optionalNumberTuple(preprocessing.image_size),
      colorMode: optionalString(preprocessing.color_mode),
      dtype: optionalString(preprocessing.dtype),
      inputRange: optionalNumberTuple(preprocessing.input_range),
      exifTranspose: preprocessing.exif_transpose === true,
      resize: optionalString(preprocessing.resize),
      rescaling: optionalString(preprocessing.rescaling),
      augmentation: optionalString(preprocessing.augmentation),
    },
    dataset: {
      trainTotal: isFiniteNumber(dataset.train_total) ? dataset.train_total : 0,
      validTotal: isFiniteNumber(dataset.valid_total) ? dataset.valid_total : 0,
      trainCounts: numberRecord(isRecord(counts.train) ? counts.train : {}),
      validCounts: numberRecord(isRecord(counts.valid) ? counts.valid : {}),
    },
    threshold: {
      value: optionalFiniteNumber(threshold.value),
      source: optionalString(threshold.source),
      objective: optionalString(threshold.objective),
      utility: optionalFiniteNumber(threshold.utility),
    },
    classes: data.classes.map(parseModelClass),
    evaluation: parseModelEvaluation(data.evaluation),
  };
}

function parsePixelStats(value: unknown): PixelStats {
  if (!isRecord(value)) {
    throw new AdminError('invalid_response', 'The API returned unexpected preprocessing data.');
  }
  return {
    min: isFiniteNumber(value.min) ? value.min : 0,
    max: isFiniteNumber(value.max) ? value.max : 0,
    mean: isFiniteNumber(value.mean) ? value.mean : 0,
    std: isFiniteNumber(value.std) ? value.std : 0,
  };
}

function parsePreprocessingOptions(data: unknown): PreprocessingOptions {
  if (!isRecord(data) || !Array.isArray(data.splits)) {
    throw new AdminError('invalid_response', 'The API returned unexpected preprocessing options.');
  }
  const splits = data.splits.flatMap((split): PreprocessingOptions['splits'] => {
    if (!isRecord(split) || typeof split.id !== 'string' || !Array.isArray(split.classes)) {
      return [];
    }
    const classes = split.classes.flatMap((option): PreprocessingOptions['splits'][number]['classes'] => {
      if (!isRecord(option) || typeof option.name !== 'string') return [];
      return [{ name: option.name, count: isFiniteNumber(option.count) ? option.count : 0 }];
    });
    return [{ id: split.id, classes }];
  });
  return {
    datasetAvailable: data.dataset_available === true,
    datasetLabel: typeof data.dataset_label === 'string' ? data.dataset_label : '',
    splits,
  };
}

function parsePreprocessingSample(data: unknown): PreprocessingSample {
  if (
    !isRecord(data) ||
    !isRecord(data.source) ||
    !isRecord(data.pixel_stats) ||
    !isRecord(data.augmentation) ||
    !Array.isArray(data.stages) ||
    !Array.isArray(data.augmentation.samples) ||
    typeof data.class_name !== 'string' ||
    !isFiniteNumber(data.index)
  ) {
    throw new AdminError('invalid_response', 'The API returned unexpected preprocessing data.');
  }

  const stages: PreprocessingStage[] = data.stages.flatMap((stage) => {
    if (
      !isRecord(stage) ||
      typeof stage.id !== 'string' ||
      typeof stage.image !== 'string' ||
      !stage.image.startsWith('data:image/')
    ) {
      return [];
    }
    return [
      {
        id: stage.id,
        image: stage.image,
        width: isFiniteNumber(stage.width) ? stage.width : 0,
        height: isFiniteNumber(stage.height) ? stage.height : 0,
        note: typeof stage.note === 'string' ? stage.note : '',
      },
    ];
  });

  const parameters = isRecord(data.augmentation.parameters) ? data.augmentation.parameters : {};
  const augmentation: AugmentationInfo = {
    trainingOnly: data.augmentation.training_only === true,
    approximate: data.augmentation.approximate === true,
    parameters: {
      rotationRange: optionalFiniteNumber(parameters.rotation_range),
      widthShiftRange: optionalFiniteNumber(parameters.width_shift_range),
      heightShiftRange: optionalFiniteNumber(parameters.height_shift_range),
      horizontalFlip: parameters.horizontal_flip === true,
    },
    samples: data.augmentation.samples.flatMap((sample) => {
      if (!isRecord(sample) || typeof sample.id !== 'string' || typeof sample.image !== 'string') {
        return [];
      }
      return [
        {
          id: sample.id,
          image: sample.image,
          width: isFiniteNumber(sample.width) ? sample.width : 0,
          height: isFiniteNumber(sample.height) ? sample.height : 0,
          label: typeof sample.label === 'string' ? sample.label : sample.id,
        },
      ];
    }),
  };

  return {
    runId: typeof data.run_id === 'string' ? data.run_id : '',
    split: typeof data.split === 'string' ? data.split : '',
    className: data.class_name,
    index: data.index,
    availableCount: isFiniteNumber(data.available_count) ? data.available_count : 0,
    fileName: typeof data.file_name === 'string' ? data.file_name : '',
    datasetLabel: typeof data.dataset_label === 'string' ? data.dataset_label : '',
    source: {
      format: optionalString(data.source.format),
      bytes: isFiniteNumber(data.source.bytes) ? data.source.bytes : 0,
      width: isFiniteNumber(data.source.width) ? data.source.width : 0,
      height: isFiniteNumber(data.source.height) ? data.source.height : 0,
      exifOrientation: isFiniteNumber(data.source.exif_orientation)
        ? data.source.exif_orientation
        : 1,
      exifTransposed: data.source.exif_transposed === true,
    },
    imageSize: optionalNumberTuple(data.image_size) ?? [224, 224],
    rescaling: typeof data.rescaling === 'string' ? data.rescaling : '',
    stages,
    pixelStats: {
      modelInput: parsePixelStats(data.pixel_stats.model_input),
      rescaled: parsePixelStats(data.pixel_stats.rescaled),
    },
    augmentation,
  };
}

export function createAdminClient(baseUrl: string) {
  function expectOk(response: RawResponse): unknown {
    if (response.status >= 200 && response.status < 300) return response.data;
    throw errorFromStatus(response.status, response.data);
  }

  async function login(input: AdminLoginInput): Promise<AdminSession> {
    const data = expectOk(
      await sendAdminJson(baseUrl, '/admin/auth/login', {
        method: 'POST',
        body: { email: input.email.trim(), password: input.password },
      }),
    );
    return parseAdminSession(data);
  }

  async function getPreprocessingOptions(
    token: string | null,
    signal?: AbortSignal,
  ): Promise<PreprocessingOptions> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    const data = expectOk(
      await sendAdminJson(baseUrl, '/admin/model/preprocessing-options', {
        method: 'GET',
        token,
        signal,
      }),
    );
    return parsePreprocessingOptions(data);
  }

  async function getPreprocessingSample(
    token: string | null,
    selection: PreprocessingSelection,
    signal?: AbortSignal,
  ): Promise<PreprocessingSample> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    const params = new URLSearchParams({
      split: selection.split,
      class: selection.className,
      index: String(selection.index),
    });
    const data = expectOk(
      await sendAdminJson(
        baseUrl,
        `/admin/model/preprocessing-sample?${params.toString()}`,
        { method: 'GET', token, signal },
      ),
    );
    return parsePreprocessingSample(data);
  }

  async function getModelInsights(
    token: string | null,
    signal?: AbortSignal,
  ): Promise<ModelInsights> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    const data = expectOk(
      await sendAdminJson(baseUrl, '/admin/model/insights', {
        method: 'GET',
        token,
        signal,
      }),
    );
    return parseModelInsights(data);
  }

  async function getMe(token: string | null, signal?: AbortSignal): Promise<AdminIdentity> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    const data = expectOk(
      await sendAdminJson(baseUrl, '/admin/auth/me', {
        method: 'GET',
        token,
        signal,
      }),
    );
    return parseAdminIdentity(data);
  }

  async function logout(token: string | null): Promise<void> {
    if (!token) return;
    expectOk(
      await sendAdminJson(baseUrl, '/admin/auth/logout', {
        method: 'POST',
        token,
      }),
    );
  }

  async function getAdmins(
    token: string | null,
    query: AdminAccountsQuery = {},
    signal?: AbortSignal,
  ): Promise<AdminAccountsResult> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    const params = new URLSearchParams();
    const q = query.q?.trim();
    if (q) params.set('q', q);
    if (query.sort) params.set('sort', query.sort);
    if (query.order) params.set('order', query.order);
    if (query.page) params.set('page', String(query.page));
    if (query.perPage) params.set('per_page', String(query.perPage));
    const search = params.toString();
    const data = expectOk(
      await sendAdminJson(baseUrl, `/admin/admins${search ? `?${search}` : ''}`, {
        method: 'GET',
        token,
        signal,
      }),
    );
    return parseAdminAccounts(data);
  }

  async function createAdmin(
    token: string | null,
    input: AdminAccountCreateInput,
  ): Promise<AdminAccount> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    const data = expectOk(
      await sendAdminJson(baseUrl, '/admin/admins', {
        method: 'POST',
        token,
        body: { email: input.email.trim(), password: input.password },
      }),
    );
    return parseAdminAccount(data);
  }

  async function updateAdmin(
    token: string | null,
    adminId: number,
    changes: AdminAccountUpdateInput,
  ): Promise<AdminAccount> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    const body: Record<string, unknown> = {};
    if (changes.email !== undefined) body.email = changes.email.trim();
    if (changes.password !== undefined) body.password = changes.password;
    if (changes.isActive !== undefined) body.is_active = changes.isActive;
    const data = expectOk(
      await sendAdminJson(baseUrl, `/admin/admins/${adminId}`, {
        method: 'PATCH',
        token,
        body,
      }),
    );
    return parseAdminAccount(data);
  }

  async function deleteAdmin(token: string | null, adminId: number): Promise<void> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    expectOk(
      await sendAdminJson(baseUrl, `/admin/admins/${adminId}`, {
        method: 'DELETE',
        token,
      }),
    );
  }

  async function getUsers(
    token: string | null,
    query: AdminUsersQuery = {},
    signal?: AbortSignal,
  ): Promise<AdminUsersResult> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    const params = new URLSearchParams();
    const q = query.q?.trim();
    if (q) params.set('q', q);
    if (query.provider && query.provider !== 'all') params.set('provider', query.provider);
    if (query.sort) params.set('sort', query.sort);
    if (query.order) params.set('order', query.order);
    if (query.page) params.set('page', String(query.page));
    if (query.perPage) params.set('per_page', String(query.perPage));
    const search = params.toString();
    const data = expectOk(
      await sendAdminJson(baseUrl, `/admin/users${search ? `?${search}` : ''}`, {
        method: 'GET',
        token,
        signal,
      }),
    );
    return parseAdminUsers(data);
  }

  async function createUser(
    token: string | null,
    input: AdminUserCreateInput,
  ): Promise<AdminUser> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    const body: Record<string, unknown> = {
      email: input.email.trim(),
      password: input.password,
    };
    const displayName = input.displayName?.trim();
    if (displayName) body.display_name = displayName;
    const data = expectOk(
      await sendAdminJson(baseUrl, '/admin/users', {
        method: 'POST',
        token,
        body,
      }),
    );
    return parseAdminUser(data);
  }

  async function updateUser(
    token: string | null,
    userId: number,
    changes: AdminUserUpdateInput,
  ): Promise<AdminUser> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    const body: Record<string, unknown> = {};
    if (changes.email !== undefined) body.email = changes.email.trim();
    if (changes.password !== undefined) body.password = changes.password;
    if (changes.displayName !== undefined) body.display_name = changes.displayName.trim();
    const data = expectOk(
      await sendAdminJson(baseUrl, `/admin/users/${userId}`, {
        method: 'PATCH',
        token,
        body,
      }),
    );
    return parseAdminUser(data);
  }

  async function deleteUser(token: string | null, userId: number): Promise<void> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    expectOk(
      await sendAdminJson(baseUrl, `/admin/users/${userId}`, {
        method: 'DELETE',
        token,
      }),
    );
  }

  async function getSpeciesCards(
    token: string | null,
    query: SpeciesListQuery = {},
    signal?: AbortSignal,
  ): Promise<PaginatedAdminSpeciesSlots> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    const qs = buildSpeciesQueryString(query);
    const data = expectOk(
      await sendAdminJson(baseUrl, `/admin/species-cards${qs}`, {
        method: 'GET',
        token,
        signal,
      }),
    );
    return parseAdminSlots(data);
  }

  async function updateSpeciesCard(
    token: string | null,
    label: SpeciesLabel,
    content: SpeciesCardContent,
    signal?: AbortSignal,
  ): Promise<AdminSpeciesSlot> {
    if (!token) throw new AdminError('missing_token', 'Admin sign-in required.', 401);
    const data = expectOk(
      await sendAdminJson(baseUrl, `/admin/species-cards/${label}`, {
        method: 'PUT',
        token,
        signal,
        body: {
          common_name: content.commonName,
          scientific_name: content.scientificName,
          description: content.description,
          habitat: content.habitat,
          coexistence: content.coexistence,
        },
      }),
    );
    return parseAdminSlot(data);
  }

  return {
    login,
    getMe,
    logout,
    getAdmins,
    createAdmin,
    updateAdmin,
    deleteAdmin,
    getUsers,
    createUser,
    updateUser,
    deleteUser,
    getSpeciesCards,
    updateSpeciesCard,
    getModelInsights,
    getPreprocessingOptions,
    getPreprocessingSample,
  };
}

export const adminClient = createAdminClient(import.meta.env.VITE_API_BASE_URL ?? '');
