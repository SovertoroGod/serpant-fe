import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
  redirect,
  useRouterState,
} from '@tanstack/react-router';
import { HealthPage } from '@/features/health/pages/health-page';
import { HomePage } from '@/features/home/home-page';
import { IdentifyPage } from '@/features/prediction/pages/identify-page';
import { AccountPage } from '@/features/auth/pages/account-page';
import { LoginPage } from '@/features/auth/pages/login-page';
import { RegisterPage } from '@/features/auth/pages/register-page';
import { GoogleCallbackPage } from '@/features/auth/pages/google-callback-page';
import { safeRedirectPath } from '@/features/auth/model/auth-validation';
import { useSessionStore, waitForSessionSettled } from '@/features/auth/model/session-store';
import { AdminShell } from '@/features/admin/components/admin-shell';
import { useAdminSessionStore, waitForAdminSessionSettled } from '@/features/admin/model/admin-session-store';
import { safeAdminRedirectPath } from '@/features/admin/model/admin-types';
import { AdminLoginPage } from '@/features/admin/pages/admin-login-page';
import { AdminAdminsPage } from '@/features/admin/pages/admin-admins-page';
import { AdminUsersPage } from '@/features/admin/pages/admin-users-page';
import { AdminSnakeEditorPage } from '@/features/admin/pages/admin-snake-editor-page';
import { AdminSnakesPage } from '@/features/admin/pages/admin-snakes-page';
import { AdminModelPage } from '@/features/admin/pages/admin-model-page';
import { AdminModelEvaluationPage } from '@/features/admin/pages/admin-model-evaluation-page';
import { AdminModelPreprocessingPage } from '@/features/admin/pages/admin-model-preprocessing-page';
import { useTranslation } from '@/shared/i18n/i18n';
import { LanguageSwitcher } from '@/shared/i18n/language-switcher';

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

function RootLayout() {
  const authenticated = useSessionStore((state) => state.status === 'authenticated');
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { t } = useTranslation();
  if (pathname === '/') return <Outlet />;
  if (['/login', '/register', '/oauth/google/callback', '/admin/login'].includes(pathname)) {
    return (
      <>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:block focus:p-4">{t('app.skipToContent')}</a>
        <main id="main-content" className="auth-canvas"><Outlet /></main>
      </>
    );
  }
  if (pathname.startsWith('/admin')) {
    return <AdminShell />;
  }
  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:block focus:p-4">{t('app.skipToContent')}</a>
      <header className="border-b border-border bg-surface">
        <nav aria-label={t('app.navAria')} className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-6 py-4">
          <Link to="/" className="text-xl font-bold tracking-tight text-primary">{t('app.brand')}</Link>
          <div className="flex flex-wrap items-center gap-1">
            <Link to="/" activeProps={{ 'aria-current': 'page' }} className="min-h-11 content-center rounded-lg px-3 text-sm font-semibold text-primary">{t('nav.overview')}</Link>
            <Link to="/identify" activeProps={{ 'aria-current': 'page' }} className="min-h-11 content-center rounded-lg px-3 text-sm font-semibold text-primary">{t('nav.identify')}</Link>
            {authenticated ? (
              <Link to="/account" activeProps={{ 'aria-current': 'page' }} className="min-h-11 content-center rounded-lg px-3 text-sm font-semibold text-primary">{t('nav.account')}</Link>
            ) : (
              <>
                <Link to="/login" activeProps={{ 'aria-current': 'page' }} className="min-h-11 content-center rounded-lg px-3 text-sm font-semibold text-primary">{t('nav.signIn')}</Link>
                <Link to="/register" activeProps={{ 'aria-current': 'page' }} className="min-h-11 content-center rounded-lg px-3 text-sm font-semibold text-primary">{t('nav.createAccount')}</Link>
              </>
            )}
            <LanguageSwitcher className="ml-1" />
          </div>
        </nav>
      </header>
      <main id="main-content" className="mx-auto max-w-5xl px-6 py-12 sm:py-16"><Outlet /></main>
      <footer className="mx-auto max-w-5xl px-6 pb-8 text-sm text-muted">{t('app.footerDisclaimer')}</footer>
    </>
  );
}

function NotFoundComponent() {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-semibold">{t('app.notFoundTitle')}</h1>
      <Link to="/" className="text-primary underline">{t('app.notFoundLink')}</Link>
    </div>
  );
}

function RootErrorComponent({ reset }: { reset: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="space-y-4">
      <h1 className="text-2xl font-semibold">{t('app.errorTitle')}</h1>
      <button type="button" onClick={reset} className="min-h-11 text-primary underline">{t('app.tryAgain')}</button>
    </div>
  );
}

const rootRoute = createRootRoute({
  component: RootLayout,
  notFoundComponent: NotFoundComponent,
  errorComponent: RootErrorComponent,
});

const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: HomePage });
const statusRoute = createRoute({ getParentRoute: () => rootRoute, path: '/status', component: HealthPage });
const identifyRoute = createRoute({ getParentRoute: () => rootRoute, path: '/identify', component: IdentifyPage });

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

const adminAdminsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin/admins',
  beforeLoad: ({ location }) => requireAdminAuthenticated(location.pathname),
  component: AdminAdminsPage,
});

const adminUsersRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin/users',
  beforeLoad: ({ location }) => requireAdminAuthenticated(location.pathname),
  component: AdminUsersPage,
});

const adminModelRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin/model',
  beforeLoad: ({ location }) => requireAdminAuthenticated(location.pathname),
  component: AdminModelPage,
});

const adminModelPreprocessingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin/model/preprocessing',
  beforeLoad: ({ location }) => requireAdminAuthenticated(location.pathname),
  component: AdminModelPreprocessingPage,
});

const adminModelEvaluationRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin/model/evaluation',
  beforeLoad: ({ location }) => requireAdminAuthenticated(location.pathname),
  component: AdminModelEvaluationPage,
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
    identifyRoute,
    loginRoute,
    registerRoute,
    accountRoute,
    googleCallbackRoute,
    adminLoginRoute,
    adminIndexRoute,
    adminSnakesRoute,
    adminAdminsRoute,
    adminUsersRoute,
    adminModelRoute,
    adminModelPreprocessingRoute,
    adminModelEvaluationRoute,
    adminSnakeEditorRoute,
  ]),
});

declare module '@tanstack/react-router' {
  interface Register { router: typeof router }
}
