import { createRootRoute, createRoute, createRouter, Link, Outlet, redirect, useRouterState } from '@tanstack/react-router';
import { HealthPage } from '@/features/health/pages/health-page';
import { HomePage } from '@/features/home/home-page';
import { AccountPage } from '@/features/auth/pages/account-page';
import { LoginPage } from '@/features/auth/pages/login-page';
import { RegisterPage } from '@/features/auth/pages/register-page';
import { GoogleCallbackPage } from '@/features/auth/pages/google-callback-page';
import { safeRedirectPath } from '@/features/auth/model/auth-validation';
import { useSessionStore, waitForSessionSettled } from '@/features/auth/model/session-store';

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

function RootLayout() {
  const authenticated = useSessionStore((state) => state.status === 'authenticated');
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  if (pathname === '/') return <Outlet />;
  if (['/login', '/register', '/oauth/google/callback'].includes(pathname)) {
    return (
      <>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:block focus:p-4">Skip to content</a>
        <main id="main-content" className="auth-canvas"><Outlet /></main>
      </>
    );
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

export const router = createRouter({
  routeTree: rootRoute.addChildren([indexRoute, statusRoute, loginRoute, registerRoute, accountRoute, googleCallbackRoute]),
});

declare module '@tanstack/react-router' {
  interface Register { router: typeof router }
}
