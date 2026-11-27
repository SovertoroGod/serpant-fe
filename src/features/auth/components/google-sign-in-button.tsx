import { useRef, useState } from 'react';
import { useTranslation } from '@/shared/i18n/i18n';
import { authClient } from '../api/auth-client';
import { startGoogleSignIn } from '../model/google-auth';
import { authErrorMessage, FormErrorSummary } from './auth-form';

export function GoogleSignInButton({ disabled, redirect, onPendingChange }: {
  disabled: boolean;
  redirect?: string;
  onPendingChange: (pending: boolean) => void;
}) {
  const { t, language } = useTranslation();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function start() {
    if (busy.current || disabled) return;
    busy.current = true;
    setPending(true);
    onPendingChange(true);
    setError(null);
    try {
      await startGoogleSignIn(authClient, redirect);
    } catch (cause) {
      setError(authErrorMessage(cause, language));
      busy.current = false;
      setPending(false);
      onPendingChange(false);
    }
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-sm text-muted">
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
        <span>{t('auth.or')}</span>
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
      </div>
      <FormErrorSummary errors={{}} formError={error} />
      <button type="button" className="inline-flex min-h-11 w-full items-center justify-center gap-3 rounded-xl border border-border bg-surface px-5 py-2.5 font-semibold text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50" disabled={disabled || pending} aria-busy={pending} onClick={() => void start()}>
        <svg aria-hidden="true" viewBox="0 0 48 48" className="size-5 shrink-0">
          <path className="fill-google-yellow" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8.1 3.2l5.7-5.7A19.9 19.9 0 0 0 24 4C13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.2-.1-2.4-.4-3.5Z" />
          <path className="fill-google-red" d="m6.3 14.7 6.6 4.8A12 12 0 0 1 24 12c3.1 0 5.9 1.2 8.1 3.2l5.7-5.7A19.9 19.9 0 0 0 24 4 20 20 0 0 0 6.3 14.7Z" />
          <path className="fill-google-green" d="M24 44c5.2 0 9.9-2 13.5-5.2l-6.2-5.2A11.9 11.9 0 0 1 24 36c-5.2 0-9.6-3.3-11.2-7.9l-6.6 5.1A20 20 0 0 0 24 44Z" />
          <path className="fill-google-blue" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4 5.6l6.2 5.2A19.9 19.9 0 0 0 44 24c0-1.2-.1-2.4-.4-3.5Z" />
        </svg>
        {pending ? t('auth.openingGoogle') : t('auth.continueGoogle')}
      </button>
    </div>
  );
}
