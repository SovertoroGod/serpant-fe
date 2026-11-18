import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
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
function fieldErrorsFromServer(error: unknown): FieldErrors | null {
  if (!isAuthError(error)) return null;
  switch (error.code) {
    case 'invalid_email':
      return { email: error.message };
    case 'invalid_username':
      return { username: error.message };
    case 'weak_password':
      return { password: error.message };
    case 'email_exists':
      return { email: 'This email is already registered. Sign in instead.' };
    default:
      return null;
  }
}

export function RegisterPage() {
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
    const fieldErrors = validateRegistration(input);
    setErrors(fieldErrors);
    setFormError(null);
    if (hasFieldErrors(fieldErrors)) return;

    try {
      await register.mutateAsync(input);
      setPassword('');
      await navigate({ href: safeRedirectPath(search.redirect) ?? '/', replace: true });
    } catch (error) {
      const serverErrors = fieldErrorsFromServer(error);
      if (serverErrors) {
        setErrors(serverErrors);
        return;
      }
      setFormError(authErrorMessage(error));
    }
  }

  return (
    <AuthPage
      title="Let curiosity lead."
      description="Create your Serpent Snap account and take a closer look at the natural world."
      footer={
        <p>
          Already registered?{' '}
          <Link to="/login" search={{ redirect: search.redirect }} className="font-semibold text-primary underline-offset-4 hover:underline">
            Sign in
          </Link>
          .
        </p>
      }
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        <FormErrorSummary errors={errors} formError={formError} />
        <TextField
          label="Email"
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
          label="Username"
          name="username"
          autoComplete="username"
          value={username}
          onChange={setUsername}
          error={errors.username}
          hint="Shown as your display name."
          disabled={pending}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          error={errors.password}
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          disabled={pending}
        />
        <SubmitButton pending={pending}>
          {register.isPending ? 'Creating account…' : 'Create account'}
        </SubmitButton>
        <p role="status" aria-live="polite" className="text-sm text-muted">
          {register.isPending ? 'Verifying your new session with the API…' : ''}
        </p>
      </form>
      <GoogleSignInButton disabled={pending} redirect={search.redirect} onPendingChange={setGooglePending} />
    </AuthPage>
  );
}
