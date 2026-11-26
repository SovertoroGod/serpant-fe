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
  | 'server_error';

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
  if (trimmed === '/admin' || trimmed === '/admin/snakes') {
    return trimmed;
  }
  if (trimmed.startsWith('/admin/snakes/')) {
    const label = trimmed.slice('/admin/snakes/'.length);
    return isSpeciesLabel(label) ? trimmed : undefined;
  }
  return undefined;
}
