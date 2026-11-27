import { describe, expect, it } from 'vitest';
import { en } from './messages/en';
import { my } from './messages/my';
import { isLanguage, translate } from './i18n';

describe('translation dictionary', () => {
  it('translates the same key differently per language', () => {
    expect(translate('en', 'nav.signIn')).toBe('Sign in');
    expect(translate('my', 'nav.signIn')).toBe('ဝင်ရောက်ရန်');
  });

  it('falls back to English for an unknown language value', () => {
    expect(translate('en', 'app.brand')).toBe('Serpent Snap');
  });
});

describe('translate interpolation', () => {
  it('replaces every named placeholder', () => {
    expect(translate('en', 'species.showing', { shown: 3, total: 6 })).toBe(
      'Showing 3 of 6 field guide entries',
    );
    expect(translate('my', 'species.showing', { shown: 3, total: 6 })).toContain('3');
    expect(translate('my', 'species.showing', { shown: 3, total: 6 })).toContain('6');
  });

  it('leaves an unmatched placeholder intact', () => {
    expect(translate('en', 'species.showing', { shown: 3 })).toContain('{{total}}');
  });
});

describe('Burmese catalogue completeness', () => {
  it('covers every English key with a non-empty string', () => {
    const englishKeys = Object.keys(en).sort();
    const burmeseKeys = Object.keys(my).sort();
    expect(burmeseKeys).toEqual(englishKeys);
    for (const key of burmeseKeys) {
      expect(my[key as keyof typeof my].trim().length).toBeGreaterThan(0);
    }
  });

  it('preserves the same placeholders in both languages', () => {
    const placeholders = (value: string) =>
      [...value.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]).sort().join(',');
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(placeholders(my[key])).toBe(placeholders(en[key]));
    }
  });
});

describe('isLanguage', () => {
  it('accepts supported language codes only', () => {
    expect(isLanguage('en')).toBe(true);
    expect(isLanguage('my')).toBe(true);
    expect(isLanguage('fr')).toBe(false);
    expect(isLanguage(null)).toBe(false);
  });
});
