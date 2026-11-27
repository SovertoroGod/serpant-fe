import { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { Button } from '@/shared/ui/button';
import { useTranslation, type Language } from '@/shared/i18n/i18n';
import { useCurrentUser, useLogoutMutation } from '../api/auth-queries';
import { isAuthError } from '../model/auth-types';
import { useSessionStore } from '../model/session-store';
import { AuthPage, authErrorMessage } from '../components/auth-form';
import { PredictionHistory } from '@/features/history/components/prediction-history';

const PROVIDER_LABELS = {
  local: 'account.providerLocal',
  google: 'account.providerGoogle',
  github: 'account.providerGithub',
} as const;

function formatDate(unixSeconds: number, language: Language): string {
  return new Date(unixSeconds * 1000).toLocaleDateString(language === 'my' ? 'my-MM' : undefined, { dateStyle: 'long' });
}

export function AccountPage() {
  const { t, language } = useTranslation();
  const status = useSessionStore((state) => state.status);
  const user = useCurrentUser();
  const logout = useLogoutMutation();
  const navigate = useNavigate();
  const [notice, setNotice] = useState<string | null>(null);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  // A later /me 401 means the token is no longer valid; drop it rather than
  // rendering cached private data.
  useEffect(() => {
    if (user.error && isAuthError(user.error) && user.error.status === 401) {
      useSessionStore.getState().clearSession();
    }
  }, [user.error]);

  async function handleLogout() {
    setLogoutError(null);
    try {
      const result = await logout.mutateAsync();
      if (result.revoked) {
        await navigate({ to: '/login', replace: true });
        return;
      }
      setNotice(t('account.logoutNotice'));
    } catch (error) {
      setLogoutError(authErrorMessage(error, language));
    }
  }

  if (status !== 'authenticated') {
    return (
      <AuthPage title={t('account.signedOutTitle')} description={t('account.signedOutDescription')}>
        <p role="status" className="text-muted">
          {notice ?? t('account.sessionEnded')}
        </p>
        <Link to="/login" className="inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline">
          {t('account.goSignIn')}
        </Link>
      </AuthPage>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <header className="space-y-2">
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">{t('account.eyebrow')}</p>
        <h1 className="text-3xl font-semibold tracking-tight">{t('account.title')}</h1>
        <p className="text-muted">{t('account.subtitle')}</p>
      </header>

      {notice ? (
        <p role="status" className="rounded-xl border border-border bg-accent p-4 text-sm">
          {notice}
        </p>
      ) : null}
      {logoutError ? (
        <p role="alert" className="rounded-xl border border-danger/40 bg-danger/5 p-4 text-sm text-danger">
          {logoutError}
        </p>
      ) : null}

      <section aria-labelledby="account-details" className="space-y-4 rounded-2xl border border-border bg-surface p-6 sm:p-8">
        <h2 id="account-details" className="text-xl font-semibold">
          {t('account.details')}
        </h2>
        {user.isPending ? (
          <p role="status" className="text-muted">
            {t('account.loading')}
          </p>
        ) : user.isError ? (
          <p role="alert" className="text-danger">
            {authErrorMessage(user.error, language)} {t('account.loadErrorSuffix')}
          </p>
        ) : user.data ? (
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-semibold text-muted">{t('account.displayName')}</dt>
              <dd className="mt-1 break-words">{user.data.displayName || '—'}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-muted">{t('account.email')}</dt>
              <dd className="mt-1 break-words">{user.data.email}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-muted">{t('account.signInMethod')}</dt>
              <dd className="mt-1">{t(PROVIDER_LABELS[user.data.provider])}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-muted">{t('account.memberSince')}</dt>
              <dd className="mt-1">{formatDate(user.data.createdAt, language)}</dd>
            </div>
          </dl>
        ) : null}
      </section>

      <PredictionHistory />

      <div className="flex flex-wrap items-center gap-4">
        <Button onClick={() => void handleLogout()} disabled={logout.isPending}>
          {logout.isPending ? t('nav.signingOut') : t('nav.signOut')}
        </Button>
        <Link to="/" className="min-h-11 content-center text-sm font-semibold text-primary underline-offset-4 hover:underline">
          {t('account.backOverview')}
        </Link>
      </div>
    </div>
  );
}
