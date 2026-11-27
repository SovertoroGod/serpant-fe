import { useMemo } from 'react';
import { create } from 'zustand';
import { en, type MessageKey } from './messages/en';
import { my } from './messages/my';

export type Language = 'en' | 'my';
export type TranslationParams = Record<string, string | number>;

const DICTIONARIES: Record<Language, Record<MessageKey, string>> = { en, my };
const STORAGE_KEY = 'serpent-snap-language';

export const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English', lang: 'en' },
  { value: 'my', label: 'မြန်မာ', lang: 'my' },
] as const satisfies readonly { value: Language; label: string; lang: Language }[];

export function isLanguage(value: unknown): value is Language {
  return value === 'en' || value === 'my';
}

function readStoredLanguage(): Language | null {
  if (typeof window === 'undefined') return null;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isLanguage(stored) ? stored : null;
  } catch {
    return null;
  }
}

/** Stored choice first, then the browser's preferred languages. */
export function detectLanguage(): Language {
  const stored = readStoredLanguage();
  if (stored) return stored;
  if (typeof navigator === 'undefined') return 'en';
  const preferred = [...(navigator.languages ?? []), navigator.language];
  return preferred.some(
    (tag) => typeof tag === 'string' && tag.toLowerCase().startsWith('my'),
  )
    ? 'my'
    : 'en';
}

/** Fills `{{name}}` placeholders and falls back to English for a missing key. */
export function translate(
  language: Language,
  key: MessageKey,
  params?: TranslationParams,
): string {
  const template = DICTIONARIES[language][key] ?? en[key] ?? key;
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (match, name: string) =>
    params[name] === undefined ? match : String(params[name]),
  );
}

type LanguageState = {
  language: Language;
  setLanguage: (language: Language) => void;
};

export const useLanguageStore = create<LanguageState>((set) => ({
  language: detectLanguage(),
  setLanguage: (language) => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, language);
      } catch {
        // A blocked storage area must not prevent switching languages.
      }
    }
    applyDocumentLanguage(language);
    set({ language });
  },
}));

/** Keeps the document language in sync for assistive tech and font selection. */
export function applyDocumentLanguage(language: Language): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = language;
  }
}

export function useTranslation() {
  const language = useLanguageStore((state) => state.language);
  const setLanguage = useLanguageStore((state) => state.setLanguage);
  const t = useMemo(
    () => (key: MessageKey, params?: TranslationParams) =>
      translate(language, key, params),
    [language],
  );
  return { language, setLanguage, t };
}
