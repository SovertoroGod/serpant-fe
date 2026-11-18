import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { authClient } from '../api/auth-client';
import { establishSession } from '../api/auth-queries';
import { exchangeGoogleCallback } from '../model/google-auth';
import { useSessionStore } from '../model/session-store';
import { AuthError } from '../model/auth-types';
import { AuthPage, FormErrorSummary, authErrorMessage } from '../components/auth-form';

export function GoogleCallbackPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const attempt = useRef<Promise<string> | null>(null);
  const mounted = useRef(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    mounted.current = true;
    // StrictMode subscribes twice to one exchange without replaying the code.
    if (!attempt.current) {
      const originalToken = useSessionStore.getState().token;
      attempt.current = exchangeGoogleCallback(authClient).then(async ({ session, redirect }) => {
        if (!mounted.current || useSessionStore.getState().token !== originalToken) {
          throw new AuthError('google_sign_in', 'This sign-in attempt is no longer active. Please start again.');
        }
        await establishSession(queryClient, session);
        return redirect;
      });
    }
    let active = true;
    void attempt.current.then(async (redirect) => {
      if (active) await navigate({ href: redirect, replace: true });
    }).catch((cause: unknown) => {
      if (active) setError(authErrorMessage(cause));
    });
    return () => { active = false; mounted.current = false; };
  }, [navigate, queryClient]);
  return (
    <AuthPage title="Google sign-in" description="Securely connecting your Serpent Snap account.">
      {error ? (
        <>
          <FormErrorSummary errors={{}} formError={error} />
          <Link to="/login" replace className="inline-flex min-h-11 items-center font-semibold text-primary underline">
            Return to sign in and start again
          </Link>
        </>
      ) : <p role="status" aria-live="polite" className="text-muted">Verifying your Google sign-in…</p>}
    </AuthPage>
  );
}
