import { queryOptions } from '@tanstack/react-query';
import { getApiConfig } from '@/shared/api/config';
import {
  isSpeciesLabel,
  SPECIES_META_BY_LABEL,
  type SpeciesLabel,
} from '../data/species';

export interface PublicSpeciesCard {
  label: SpeciesLabel;
  commonName: string;
  scientificName: string;
  description: string;
  habitat: string;
  coexistence: string;
  venomous: boolean;
  artIndex: 0 | 1 | 2 | 3 | 4 | 5;
  artClass: string;
  caveat?: string;
  updatedAt: number;
}

export const publicSpeciesKeys = {
  all: ['species-cards'] as const,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parsePublicSpeciesCards(data: unknown): PublicSpeciesCard[] {
  if (!isRecord(data) || !Array.isArray(data.cards)) {
    throw new Error('The API returned an unexpected species-cards response.');
  }

  const cards: PublicSpeciesCard[] = [];
  for (const item of data.cards) {
    if (!isRecord(item) || !isSpeciesLabel(item.label)) {
      throw new Error('The API returned an invalid species card entry.');
    }
    const {
      label,
      common_name,
      scientific_name,
      description,
      habitat,
      coexistence,
      updated_at,
    } = item;
    if (
      typeof common_name !== 'string' || !common_name.trim() ||
      typeof scientific_name !== 'string' || !scientific_name.trim() ||
      typeof description !== 'string' || !description.trim() ||
      typeof habitat !== 'string' || !habitat.trim() ||
      typeof coexistence !== 'string' || !coexistence.trim() ||
      typeof updated_at !== 'number' || !Number.isFinite(updated_at)
    ) {
      throw new Error('The API returned an incomplete species card entry.');
    }

    const meta = SPECIES_META_BY_LABEL[label];
    cards.push({
      label,
      commonName: common_name,
      scientificName: scientific_name,
      description,
      habitat,
      coexistence,
      venomous: meta.venomous,
      artIndex: meta.artIndex,
      artClass: meta.artClass,
      caveat: meta.caveat,
      updatedAt: updated_at,
    });
  }

  return cards;
}

export async function fetchPublicSpeciesCards(
  baseUrl: string = import.meta.env.VITE_API_BASE_URL ?? '',
  { signal, timeoutMs = 10_000 }: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<PublicSpeciesCard[]> {
  const config = getApiConfig(baseUrl);
  if (!config.ok) throw new Error(config.error);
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
    const response = await fetch(`${config.baseUrl}/species-cards`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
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
        throw new Error(`Unable to load field guide entries (HTTP ${response.status}).`);
      }
      throw new Error('The API returned invalid JSON for species cards.');
    }

    if (!response.ok) {
      const message =
        isRecord(data) && typeof data.message === 'string' && data.message
          ? data.message
          : `Unable to load field guide entries (HTTP ${response.status}).`;
      throw new Error(message);
    }

    return parsePublicSpeciesCards(data);
  } catch (error) {
    if (signal?.aborted) throw signal.reason;
    if (timedOut) throw new Error('Field guide request timed out. Please try again.');
    if (error instanceof TypeError) {
      throw new Error('Could not reach the API to load field guide entries.');
    }
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

export function publicSpeciesQueryOptions(
  baseUrl: string = import.meta.env.VITE_API_BASE_URL ?? '',
) {
  return queryOptions({
    queryKey: publicSpeciesKeys.all,
    queryFn: ({ signal }) => fetchPublicSpeciesCards(baseUrl, { signal }),
    staleTime: 30_000,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    retry: 1,
  });
}
