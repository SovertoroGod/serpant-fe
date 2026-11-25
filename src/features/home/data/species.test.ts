import { describe, expect, it } from 'vitest';
import { SPECIES_LABELS, SPECIES_META, SPECIES_META_BY_LABEL, isSpeciesLabel } from './species';

describe('landing field guide metadata', () => {
  it('covers exactly the six named model categories in fixed order', () => {
    expect(SPECIES_LABELS).toEqual([
      'banded_krait',
      'burmese_python',
      'cobra',
      'oriental_rat_snake',
      'reticulated_python',
      'russell_viper',
    ]);
    expect(SPECIES_META.map((entry) => entry.label)).toEqual(SPECIES_LABELS);
    expect(new Set(SPECIES_META.map((entry) => entry.label)).size).toBe(6);
  });

  it('provides three entries for each venom filter and a unique illustration cell', () => {
    expect(SPECIES_META.filter((entry) => entry.venomous)).toHaveLength(3);
    expect(SPECIES_META.filter((entry) => !entry.venomous)).toHaveLength(3);
    expect(SPECIES_META.map((entry) => entry.artIndex)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('preserves read-only ambiguity caveats for cobra and russell_viper', () => {
    expect(SPECIES_META_BY_LABEL.cobra.caveat).toBeTruthy();
    expect(SPECIES_META_BY_LABEL.russell_viper.caveat).toBeTruthy();
    expect(isSpeciesLabel('cobra')).toBe(true);
    expect(isSpeciesLabel('unknown_snake')).toBe(false);
  });
});
