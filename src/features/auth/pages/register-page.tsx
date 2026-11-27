import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { translate, useTranslation, type Language } from '@/shared/i18n/i18n';
import { useRegisterMutation } from '../api/auth-queries';
import { GoogleSignInButton } from '../components/google-sign-in-button';
import { hasFieldErrors, safeRedirectPath, validateRegistration } from '../model/auth-validation';
import { MIN_PASSWORD_LENGTH, isAuthError, type FieldErrors } from '../model/auth-types';
import {
  AuthPage,
  FormErrorSummary,
  PasswordField,
  SubmitButton,
  TextField,
  authErrorMessage,
} from '../components/auth-form';

/** Maps backend validation codes back onto the fields that caused them. */
function fieldErrorsFromServer(error: unknown, language: Language): FieldErrors | null {
  if (!isAuthError(error)) return null;
  switch (error.code) {
    case 'invalid_email':
      return { email: error.message };
    case 'invalid_username':
      return { username: error.message };
    case 'weak_password':
      return { password: error.message };
    case 'email_exists':
      return { email: translate(language, 'auth.emailExists') };
    default:
      return null;
  }
}

export function RegisterPage() {
  const { t, language } = useTranslation();
  const search = useSearch({ from: '/register' });
  const navigate = useNavigate();
  const register = useRegisterMutation();
  const [googlePending, setGooglePending] = useState(false);
  const pending = register.isPending || googlePending;
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const input = { email, username, password };
    const fieldErrors = validateRegistration(input, language);
    setErrors(fieldErrors);
    setFormError(null);
    if (hasFieldErrors(fieldErrors)) return;

    try {
      await register.mutateAsync(input);
      setPassword('');
      await navigate({ href: safeRedirectPath(search.redirect) ?? '/', replace: true });
    } catch (error) {
      const serverErrors = fieldErrorsFromServer(error, language);
      if (serverErrors) {
        setErrors(serverErrors);
        return;
      }
      setFormError(authErrorMessage(error, language));
    }
  }

  return (
    <AuthPage
      title={t('auth.registerTitle')}
      description={t('auth.registerDescription')}
      footer={
        <p>
          {t('auth.alreadyRegistered')}{' '}
          <Link to="/login" search={{ redirect: search.redirect }} className="font-semibold text-primary underline-offset-4 hover:underline">
            {t('auth.signIn')}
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
        <TextField
          label={t('auth.username')}
          name="username"
          autoComplete="username"
          value={username}
          onChange={setUsername}
          error={errors.username}
          hint={t('auth.usernameHint')}
          disabled={pending}
        />
        <PasswordField
          label={t('auth.password')}
          name="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          error={errors.password}
          hint={t('auth.passwordHint', { count: MIN_PASSWORD_LENGTH })}
          disabled={pending}
        />
        <SubmitButton pending={pending}>
          {register.isPending ? t('auth.creatingAccount') : t('auth.createAccount')}
        </SubmitButton>
        <p role="status" aria-live="polite" className="text-sm text-muted">
          {register.isPending ? t('auth.verifyingNewSession') : ''}
        </p>
      </form>
      <GoogleSignInButton disabled={pending} redirect={search.redirect} onPendingChange={setGooglePending} />
    </AuthPage>
  );
}
