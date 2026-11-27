import { LANGUAGE_OPTIONS, useTranslation, type Language } from './i18n';

/** Compact language picker used in every app shell. */
export function LanguageSwitcher({ className = '' }: { className?: string }) {
  const { language, setLanguage, t } = useTranslation();

  return (
    <label className={`inline-flex min-h-11 items-center gap-2 text-sm ${className}`}>
      <span className="sr-only">{t('app.language')}</span>
      <svg
        aria-hidden="true"
        className="size-4 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9S14.5 18.4 12 21M12 3C9.5 5.6 8.2 8.6 8.2 12s1.3 6.4 3.8 9" />
      </svg>
      <select
        value={language}
        onChange={(event) => setLanguage(event.target.value as Language)}
        className="min-h-9 rounded-lg border border-border bg-surface px-2.5 py-1 text-sm font-semibold text-foreground transition-colors hover:border-primary"
      >
        {LANGUAGE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value} lang={option.lang}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
