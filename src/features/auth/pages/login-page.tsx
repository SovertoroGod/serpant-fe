import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useTranslation } from '@/shared/i18n/i18n';
import { useLoginMutation } from '../api/auth-queries';
import { GoogleSignInButton } from '../components/google-sign-in-button';
import { hasFieldErrors, safeRedirectPath, validateLogin } from '../model/auth-validation';
import type { FieldErrors } from '../model/auth-types';
import {
  AuthPage,
  FormErrorSummary,
  PasswordField,
  SubmitButton,
  TextField,
  authErrorMessage,
} from '../components/auth-form';

export function LoginPage() {
  const { t, language } = useTranslation();
  const search = useSearch({ from: '/login' });
  const navigate = useNavigate();
  const login = useLoginMutation();
  const [googlePending, setGooglePending] = useState(false);
  const pending = login.isPending || googlePending;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const input = { email, password };
    const fieldErrors = validateLogin(input, language);
    setErrors(fieldErrors);
    setFormError(null);
    if (hasFieldErrors(fieldErrors)) return;

    try {
      await login.mutateAsync(input);
      setPassword('');
      await navigate({ href: safeRedirectPath(search.redirect) ?? '/', replace: true });
    } catch (error) {
      setFormError(authErrorMessage(error, language));
    }
  }

  return (
    <AuthPage
      title={t('auth.loginTitle')}
      description={t('auth.loginDescription')}
      footer={
        <p>
          {t('auth.newHere')}{' '}
          <Link to="/register" search={{ redirect: search.redirect }} className="font-semibold text-primary underline-offset-4 hover:underline">
            {t('auth.createAccountLink')}
          </Link>
          .
        </p>
      }
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        <FormErrorSummary errors={errors} formError={formError} />
        <TextField
          label={t('auth.email')}
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
          error={errors.email}
          disabled={pending}
          autoFocus
        />
        <PasswordField
          label={t('auth.password')}
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          error={errors.password}
          disabled={pending}
        />
        <SubmitButton pending={pending}>{login.isPending ? t('auth.signingIn') : t('auth.signIn')}</SubmitButton>
        <p role="status" aria-live="polite" className="text-sm text-muted">
          {login.isPending ? t('auth.verifyingSession') : ''}
        </p>
      </form>
      <GoogleSignInButton disabled={pending} redirect={search.redirect} onPendingChange={setGooglePending} />
    </AuthPage>
  );
}
