import { useEffect, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { Button } from '@/shared/ui/button';
import { useCurrentUser, useLogoutMutation } from '../api/auth-queries';
import { isAuthError } from '../model/auth-types';
import { useSessionStore } from '../model/session-store';
import { AuthPage, authErrorMessage } from '../components/auth-form';

const PROVIDER_LABELS = {
  local: 'Email and password',
  google: 'Google',
  github: 'GitHub',
} as const;

function formatDate(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleDateString(undefined, { dateStyle: 'long' });
}

export function AccountPage() {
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
      setNotice(
        'You are signed out on this device, but the API could not confirm the session was revoked. The token expires on its own; close this tab if you shared the device.',
      );
    } catch (error) {
      setLogoutError(authErrorMessage(error));
    }
  }

  if (status !== 'authenticated') {
    return (
      <AuthPage title="Signed out" description="This account view requires a verified session.">
        <p role="status" className="text-muted">
          {notice ?? 'Your session has ended. Sign in to continue.'}
        </p>
        <Link to="/login" className="inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline">
          Go to sign in
        </Link>
      </AuthPage>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <header className="space-y-2">
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">Account</p>
        <h1 className="text-3xl font-semibold tracking-tight">Your Serpent Snap account</h1>
        <p className="text-muted">This view is only rendered after the API confirms the session with <code>GET /me</code>.</p>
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
          Account details
        </h2>
        {user.isPending ? (
          <p role="status" className="text-muted">
            Loading your account…
          </p>
        ) : user.isError ? (
          <p role="alert" className="text-danger">
            {authErrorMessage(user.error)} Reload the page to try again, or sign out.
          </p>
        ) : user.data ? (
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-semibold text-muted">Display name</dt>
              <dd className="mt-1 break-words">{user.data.displayName || '—'}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-muted">Email</dt>
              <dd className="mt-1 break-words">{user.data.email}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-muted">Sign-in method</dt>
              <dd className="mt-1">{PROVIDER_LABELS[user.data.provider]}</dd>
            </div>
            <div>
              <dt className="text-sm font-semibold text-muted">Member since</dt>
              <dd className="mt-1">{formatDate(user.data.createdAt)}</dd>
            </div>
          </dl>
        ) : null}
      </section>

      <div className="flex flex-wrap items-center gap-4">
        <Button onClick={() => void handleLogout()} disabled={logout.isPending}>
          {logout.isPending ? 'Signing out…' : 'Sign out'}
        </Button>
        <Link to="/" className="min-h-11 content-center text-sm font-semibold text-primary underline-offset-4 hover:underline">
          Back to overview
        </Link>
      </div>
    </div>
  );
}
