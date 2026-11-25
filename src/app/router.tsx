import { useQueryClient } from '@tanstack/react-query';
import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
  redirect,
  useNavigate,
  useRouterState,
} from '@tanstack/react-router';
import { HealthPage } from '@/features/health/pages/health-page';
import { HomePage } from '@/features/home/home-page';
import { AccountPage } from '@/features/auth/pages/account-page';
import { LoginPage } from '@/features/auth/pages/login-page';
import { RegisterPage } from '@/features/auth/pages/register-page';
import { GoogleCallbackPage } from '@/features/auth/pages/google-callback-page';
import { safeRedirectPath } from '@/features/auth/model/auth-validation';
import { useSessionStore, waitForSessionSettled } from '@/features/auth/model/session-store';
import { dropAdminQueries, useAdminLogoutMutation } from '@/features/admin/api/admin-queries';
import { useAdminSessionStore, waitForAdminSessionSettled } from '@/features/admin/model/admin-session-store';
import { safeAdminRedirectPath } from '@/features/admin/model/admin-types';
import { AdminLoginPage } from '@/features/admin/pages/admin-login-page';
import { AdminSnakeEditorPage } from '@/features/admin/pages/admin-snake-editor-page';
import { AdminSnakesPage } from '@/features/admin/pages/admin-snakes-page';

async function requireAuthenticated() {
  if (useSessionStore.getState().status === 'checking') await waitForSessionSettled();
  if (useSessionStore.getState().status !== 'authenticated') {
    throw redirect({ to: '/login', search: { redirect: '/account' } });
  }
}

async function requireGuest() {
  if (useSessionStore.getState().status === 'checking') await waitForSessionSettled();
  if (useSessionStore.getState().status === 'authenticated') {
    throw redirect({ to: '/' });
  }
}

async function requireAdminAuthenticated(pathname: string) {
  if (useAdminSessionStore.getState().status === 'checking') {
    await waitForAdminSessionSettled();
  }
  if (useAdminSessionStore.getState().status !== 'authenticated') {
    const safeTarget = safeAdminRedirectPath(pathname);
    throw redirect({
      to: '/admin/login',
      search: safeTarget && safeTarget !== '/admin' ? { redirect: safeTarget } : {},
    });
  }
}

async function requireAdminGuest() {
  if (useAdminSessionStore.getState().status === 'checking') {
    await waitForAdminSessionSettled();
  }
  if (useAdminSessionStore.getState().status === 'authenticated') {
    throw redirect({ to: '/admin/snakes' });
  }
}

function AdminShell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const admin = useAdminSessionStore((s) => s.admin);
  const logoutMutation = useAdminLogoutMutation();

  async function handleSignOut() {
    try {
      await logoutMutation.mutateAsync();
      await navigate({ to: '/admin/login', search: {} });
    } catch {
      // Error state is retained on logoutMutation so the admin can retry revocation.
    }
  }

  function handleClearLocalOnly() {
    useAdminSessionStore.getState().clearSession();
    dropAdminQueries(queryClient);
    logoutMutation.reset();
    void navigate({ to: '/admin/login', search: {} });
  }

  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:block focus:p-4">Skip to content</a>
      <header className="border-b border-border bg-surface">
        <nav aria-label="Admin navigation" className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-4">
          <div className="flex items-center gap-3">
            <Link to="/admin/snakes" className="text-xl font-bold tracking-tight text-primary">
              Serpent Snap Admin
            </Link>
            {admin && (
              <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-medium text-forest">
                {admin.email}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin/snakes"
              activeProps={{ 'aria-current': 'page' }}
              className="min-h-11 content-center rounded-lg px-3 text-sm font-semibold text-primary"
            >
              Species cards
            </Link>
            <Link
              to="/"
              className="min-h-11 content-center rounded-lg px-3 text-sm font-semibold text-muted hover:text-primary"
            >
              Public homepage
            </Link>
            <button
              type="button"
              disabled={logoutMutation.isPending}
              onClick={() => void handleSignOut()}
              className="min-h-10 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-foreground hover:bg-accent disabled:opacity-60"
            >
              {logoutMutation.isPending ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </nav>
        {logoutMutation.isError && (
          <div role="alert" className="border-t border-danger/30 bg-danger/5 px-6 py-3">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 text-sm text-danger">
              <span>
                Server session could not be revoked ({logoutMutation.error instanceof Error ? logoutMutation.error.message : 'network error'}).
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="rounded-lg border border-danger/40 bg-surface px-3 py-1 text-xs font-semibold text-danger hover:bg-danger/10"
                >
                  Retry sign out
                </button>
                <button
                  type="button"
                  onClick={handleClearLocalOnly}
                  className="rounded-lg px-3 py-1 text-xs font-medium text-muted hover:text-foreground"
                >
                  Clear local session only
                </button>
              </div>
            </div>
          </div>
        )}
      </header>
      <main id="main-content" className="mx-auto max-w-5xl px-6 py-10 sm:py-12">
        <Outlet />
      </main>
    </>
  );
}

function RootLayout() {
  const authenticated = useSessionStore((state) => state.status === 'authenticated');
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  if (pathname === '/') return <Outlet />;
  if (['/login', '/register', '/oauth/google/callback', '/admin/login'].includes(pathname)) {
    return (
      <>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:block focus:p-4">Skip to content</a>
        <main id="main-content" className="auth-canvas"><Outlet /></main>
      </>
    );
  }
  if (pathname.startsWith('/admin')) {
    return <AdminShell />;
  }
  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:block focus:p-4">Skip to content</a>
      <header className="border-b border-border bg-surface">
        <nav aria-label="Main navigation" className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-4">
          <Link to="/" className="text-xl font-bold tracking-tight text-primary">Serpent Snap</Link>
          <div className="flex flex-wrap items-center gap-1">
            <Link to="/" activeProps={{ 'aria-current': 'page' }} className="min-h-11 content-center rounded-lg px-3 text-sm font-semibold text-primary">Overview</Link>
            {authenticated ? (
              <Link to="/account" activeProps={{ 'aria-current': 'page' }} className="min-h-11 content-center rounded-lg px-3 text-sm font-semibold text-primary">Account</Link>
            ) : (
              <>
                <Link to="/login" activeProps={{ 'aria-current': 'page' }} className="min-h-11 content-center rounded-lg px-3 text-sm font-semibold text-primary">Sign in</Link>
                <Link to="/register" activeProps={{ 'aria-current': 'page' }} className="min-h-11 content-center rounded-lg px-3 text-sm font-semibold text-primary">Create account</Link>
              </>
            )}
          </div>
        </nav>
      </header>
      <main id="main-content" className="mx-auto max-w-5xl px-6 py-12 sm:py-16"><Outlet /></main>
      <footer className="mx-auto max-w-5xl px-6 pb-8 text-sm text-muted">Informational tools, not a substitute for expert snake identification.</footer>
    </>
  );
}

const rootRoute = createRootRoute({
  component: RootLayout,
  notFoundComponent: () => <div className="space-y-4"><h1 className="text-3xl font-semibold">Page not found</h1><Link to="/" className="text-primary underline">Return to overview</Link></div>,
  errorComponent: ({ reset }) => <div role="alert" className="space-y-4"><h1 className="text-2xl font-semibold">Unable to display this page</h1><button type="button" onClick={reset} className="min-h-11 text-primary underline">Try again</button></div>,
});

const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: HomePage });
const statusRoute = createRoute({ getParentRoute: () => rootRoute, path: '/status', component: HealthPage });

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const redirect = safeRedirectPath(search.redirect);
    return redirect ? { redirect } : {};
  },
  beforeLoad: requireGuest,
  component: LoginPage,
});

const registerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/register',
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const redirect = safeRedirectPath(search.redirect);
    return redirect ? { redirect } : {};
  },
  beforeLoad: requireGuest,
  component: RegisterPage,
});

const accountRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/account',
  beforeLoad: requireAuthenticated,
  component: AccountPage,
});

const googleCallbackRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/oauth/google/callback',
  component: GoogleCallbackPage,
});

const adminLoginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin/login',
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const redirectPath = safeAdminRedirectPath(search.redirect);
    return redirectPath ? { redirect: redirectPath } : {};
  },
  beforeLoad: requireAdminGuest,
  component: AdminLoginPage,
});

const adminIndexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin',
  beforeLoad: async ({ location }) => {
    await requireAdminAuthenticated(location.pathname);
    throw redirect({ to: '/admin/snakes' });
  },
});

const adminSnakesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin/snakes',
  beforeLoad: ({ location }) => requireAdminAuthenticated(location.pathname),
  component: AdminSnakesPage,
});

const adminSnakeEditorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin/snakes/$label',
  beforeLoad: ({ location }) => requireAdminAuthenticated(location.pathname),
  component: AdminSnakeEditorPage,
});

export const router = createRouter({
  routeTree: rootRoute.addChildren([
    indexRoute,
    statusRoute,
    loginRoute,
    registerRoute,
    accountRoute,
    googleCallbackRoute,
    adminLoginRoute,
    adminIndexRoute,
    adminSnakesRoute,
    adminSnakeEditorRoute,
  ]),
});

declare module '@tanstack/react-router' {
  interface Register { router: typeof router }
}
