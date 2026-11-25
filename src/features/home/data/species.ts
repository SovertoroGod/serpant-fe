export type SpeciesLabel =
  | 'banded_krait'
  | 'burmese_python'
  | 'cobra'
  | 'oriental_rat_snake'
  | 'reticulated_python'
  | 'russell_viper';

export const SPECIES_LABELS: readonly SpeciesLabel[] = [
  'banded_krait',
  'burmese_python',
  'cobra',
  'oriental_rat_snake',
  'reticulated_python',
  'russell_viper',
] as const;

export interface SpeciesMeta {
  label: SpeciesLabel;
  venomous: boolean;
  artIndex: 0 | 1 | 2 | 3 | 4 | 5;
  artClass: string;
  /** Read-only classification caveat preserved regardless of editable card text. */
  caveat?: string;
}

export const SPECIES_META: readonly SpeciesMeta[] = [
  {
    label: 'banded_krait',
    venomous: true,
    artIndex: 0,
    artClass: 'home-species-art-krait',
  },
  {
    label: 'burmese_python',
    venomous: false,
    artIndex: 1,
    artClass: 'home-species-art-burmese-python',
  },
  {
    label: 'cobra',
    venomous: true,
    artIndex: 2,
    artClass: 'home-species-art-cobra',
    caveat: 'Model category covers multiple Naja cobra species.',
  },
  {
    label: 'oriental_rat_snake',
    venomous: false,
    artIndex: 3,
    artClass: 'home-species-art-rat-snake',
  },
  {
    label: 'reticulated_python',
    venomous: false,
    artIndex: 4,
    artClass: 'home-species-art-reticulated-python',
  },
  {
    label: 'russell_viper',
    venomous: true,
    artIndex: 5,
    artClass: 'home-species-art-russells-viper',
    caveat: 'Model label does not distinguish Russell’s viper from eastern Russell’s viper.',
  },
] as const;

export const SPECIES_META_BY_LABEL: Record<SpeciesLabel, SpeciesMeta> = {
  banded_krait: SPECIES_META[0],
  burmese_python: SPECIES_META[1],
  cobra: SPECIES_META[2],
  oriental_rat_snake: SPECIES_META[3],
  reticulated_python: SPECIES_META[4],
  russell_viper: SPECIES_META[5],
};

export function isSpeciesLabel(value: unknown): value is SpeciesLabel {
  return typeof value === 'string' && (SPECIES_LABELS as readonly string[]).includes(value);
}
