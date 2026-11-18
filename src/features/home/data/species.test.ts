import { describe, expect, it } from 'vitest';
import { species } from './species';

describe('landing field guide', () => {
  it('covers exactly the six named model categories without presenting unknown as a species', () => {
    expect(species.map((entry) => entry.label)).toEqual([
      'banded_krait', 'burmese_python', 'cobra', 'oriental_rat_snake', 'reticulated_python', 'russell_viper',
    ]);
    expect(new Set(species.map((entry) => entry.label)).size).toBe(6);
  });

  it('provides three entries for each venom filter and a unique illustration cell', () => {
    expect(species.filter((entry) => entry.venomous)).toHaveLength(3);
    expect(species.filter((entry) => !entry.venomous)).toHaveLength(3);
    expect(species.map((entry) => entry.artIndex)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('provides educational details and coexistence guidance for every entry', () => {
    for (const entry of species) {
      expect(entry.commonName).toBeTruthy();
      expect(entry.scientificName).toBeTruthy();
      expect(entry.description).toBeTruthy();
      expect(entry.habitat).toBeTruthy();
      expect(entry.coexistence).toBeTruthy();
    }
  });
});
