import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { type FormEvent, useRef, useState } from 'react';
import { BrandLogo } from '@/shared/ui/brand-logo';
import { Button } from '@/shared/ui/button';
import { establishAdminSession, useAdminLoginMutation } from '../api/admin-queries';
import { useAdminSessionStore } from '../model/admin-session-store';
import { safeAdminRedirectPath } from '../model/admin-types';
import { useTranslation } from '@/shared/i18n/i18n';
import { LanguageSwitcher } from '@/shared/i18n/language-switcher';

export function AdminLoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const search = useSearch({ strict: false }) as { redirect?: string };
  const targetPath = safeAdminRedirectPath(search.redirect) ?? '/admin/snakes';

  const status = useAdminSessionStore((s) => s.status);
  const token = useAdminSessionStore((s) => s.token);
  const admin = useAdminSessionStore((s) => s.admin);
  const expiresAt = useAdminSessionStore((s) => s.expiresAt);
  const verificationError = useAdminSessionStore((s) => s.verificationError);

  const loginMutation = useAdminLoginMutation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [retryingVerify, setRetryingVerify] = useState(false);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const isPending = loginMutation.isPending || status === 'checking' || retryingVerify;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setFormError(t('admin.login.invalidEmail'));
      emailRef.current?.focus();
      return;
    }
    if (!password) {
      setFormError(t('admin.login.missingPassword'));
      passwordRef.current?.focus();
      return;
    }

    try {
      await loginMutation.mutateAsync({ email: trimmedEmail, password });
      await navigate({ to: targetPath as '/admin/snakes' });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : t('admin.login.unable'));
    }
  }

  async function handleRetryVerification() {
    if (!token || !admin || !expiresAt) return;
    setRetryingVerify(true);
    setFormError(null);
    try {
      await establishAdminSession(queryClient, { token, admin, expiresAt });
      await navigate({ to: targetPath as '/admin/snakes' });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : t('admin.login.verifyFailed'));
    } finally {
      setRetryingVerify(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-12">
      <div className="rounded-2xl border border-border bg-surface p-8 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <BrandLogo />
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            {t('admin.badge')}
          </span>
        </div>

        <div className="mt-4 flex justify-end">
          <LanguageSwitcher />
        </div>

        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-forest">
          {t('admin.login.title')}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {t('admin.login.description')}
        </p>

        {status === 'verification-error' && verificationError && (
          <div role="alert" className="mt-5 rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger">
            <p className="font-medium">{t('admin.login.couldNotVerify')}</p>
            <p className="mt-1">{verificationError}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={retryingVerify}
                onClick={() => void handleRetryVerification()}
                className="min-h-10 rounded-lg border border-danger/40 bg-surface px-3 py-1.5 text-xs font-semibold text-danger hover:bg-danger/10"
              >
                {retryingVerify ? t('admin.login.retrying') : t('admin.login.retryVerification')}
              </button>
              <button
                type="button"
                onClick={() => useAdminSessionStore.getState().clearSession()}
                className="min-h-10 rounded-lg px-3 py-1.5 text-xs font-medium text-muted hover:text-foreground"
              >
                {t('admin.login.clearSession')}
              </button>
            </div>
          </div>
        )}

        {formError && (
          <div role="alert" className="mt-5 rounded-xl border border-danger/30 bg-danger/5 p-3.5 text-sm text-danger">
            {formError}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-6 space-y-5">
          <div>
            <label htmlFor="admin-email" className="mb-1.5 block text-sm font-medium text-foreground">
              {t('admin.login.emailLabel')}
            </label>
            <input
              ref={emailRef}
              id="admin-email"
              name="email"
              type="email"
              autoComplete="username"
              required
              disabled={isPending}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-border bg-surface px-4 text-sm text-foreground placeholder:text-muted focus:border-primary disabled:opacity-60"
              placeholder={t('admin.login.emailPlaceholder')}
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="mb-1.5 block text-sm font-medium text-foreground">
              {t('admin.login.passwordLabel')}
            </label>
            <div className="relative">
              <input
                ref={passwordRef}
                id="admin-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                disabled={isPending}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-border bg-surface py-2 pl-4 pr-20 text-sm text-foreground placeholder:text-muted focus:border-primary disabled:opacity-60"
                placeholder={t('admin.login.passwordPlaceholder')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                aria-pressed={showPassword}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-accent"
              >
                {showPassword ? t('admin.login.hide') : t('admin.login.show')}
              </button>
            </div>
          </div>

          <Button type="submit" disabled={isPending} className="w-full justify-center">
            {isPending ? t('admin.login.signingIn') : t('auth.signIn')}
          </Button>
        </form>

        <div className="mt-6 border-t border-border/60 pt-4 text-center text-sm text-muted">
          <Link to="/" className="font-medium text-primary hover:underline">
            {t('admin.login.returnHome')}
          </Link>
        </div>
      </div>
    </div>
  );
}
