import { LANGUAGE_OPTIONS, useTranslation, type Language } from './i18n';

type Tone = 'default' | 'onDark';

const TONE_CLASSES: Record<Tone, string> = {
  default: 'border-border bg-surface text-foreground hover:border-primary hover:bg-accent',
  onDark: 'border-on-forest/25 bg-transparent text-on-forest hover:bg-on-forest/10',
};

/** One-click switch between English and Burmese, labelled with the target language. */
export function LanguageToggle({
  className = '',
  tone = 'default',
}: {
  className?: string;
  tone?: Tone;
}) {
  const { language, setLanguage, t } = useTranslation();
  const nextLanguage: Language = language === 'en' ? 'my' : 'en';
  const next = LANGUAGE_OPTIONS.find((option) => option.value === nextLanguage) ?? LANGUAGE_OPTIONS[0];
  const label =
    nextLanguage === 'my' ? t('app.switchToBurmese') : t('app.switchToEnglish');

  return (
    <button
      type="button"
      onClick={() => setLanguage(nextLanguage)}
      aria-label={label}
      title={label}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${TONE_CLASSES[tone]} ${className}`}
    >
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
      <span lang={next.lang}>{next.label}</span>
    </button>
  );
}
