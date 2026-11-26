import { useQueryClient } from '@tanstack/react-query';
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { BrandLogo } from '@/shared/ui/brand-logo';
import { dropAdminQueries, useAdminLogoutMutation } from '../api/admin-queries';
import { useAdminSessionStore } from '../model/admin-session-store';

export function AdminShell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const admin = useAdminSessionStore((s) => s.admin);
  const logoutMutation = useAdminLogoutMutation();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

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

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-forest p-5 text-on-forest">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-2 border-b border-on-forest/15 pb-4">
          <Link to="/admin/snakes" className="inline-flex items-center gap-2.5 rounded-lg">
            <BrandLogo />
          </Link>
          <span className="rounded-full bg-lime/20 px-2.5 py-0.5 text-xs font-semibold text-lime">
            Admin
          </span>
        </div>

        <nav aria-label="Admin navigation" className="space-y-6">
          <div className="space-y-1">
            <p className="px-3 text-xs font-semibold uppercase tracking-widest text-forest-muted">
              Workspace
            </p>
            <Link
              to="/admin/snakes"
              activeProps={{ 'aria-current': 'page', className: 'bg-on-forest/15 text-on-forest' }}
              className="flex min-h-11 items-center rounded-xl px-3 py-2 text-sm font-semibold text-forest-muted transition-colors hover:bg-on-forest/10 hover:text-on-forest"
            >
              Banner
            </Link>
            <Link
              to="/"
              className="flex min-h-11 items-center rounded-xl px-3 py-2 text-sm font-medium text-forest-muted transition-colors hover:bg-on-forest/10 hover:text-on-forest"
            >
              Public homepage ↗
            </Link>
          </div>
        </nav>
      </div>

      <div className="mt-8 space-y-3 border-t border-on-forest/15 pt-4">
        {admin && (
          <div className="rounded-xl bg-on-forest/10 px-3 py-2.5">
            <p className="truncate text-sm font-medium text-on-forest">{admin.email}</p>
            <p className="text-xs text-forest-muted">Role: {admin.role}</p>
          </div>
        )}
        <button
          type="button"
          disabled={logoutMutation.isPending}
          onClick={() => void handleSignOut()}
          className="min-h-11 w-full rounded-xl border border-on-forest/25 bg-transparent px-4 py-2 text-sm font-semibold text-on-forest transition-colors hover:bg-on-forest/10 disabled:opacity-60"
        >
          {logoutMutation.isPending ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-svh flex-col bg-auth-canvas lg:flex-row">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:block focus:p-4">
        Skip to content
      </a>

      {/* Mobile top bar */}
      <header className="flex items-center justify-between border-b border-border bg-forest px-4 py-3 text-on-forest lg:hidden">
        <div className="flex items-center gap-2.5">
          <Link to="/admin/snakes" className="inline-flex items-center gap-2 rounded-lg">
            <BrandLogo />
          </Link>
          <span className="rounded-full bg-lime/20 px-2 py-0.5 text-xs font-semibold text-lime">
            Admin
          </span>
        </div>
        <button
          type="button"
          aria-expanded={mobileNavOpen}
          aria-controls="admin-sidebar"
          onClick={() => setMobileNavOpen((prev) => !prev)}
          className="min-h-11 rounded-xl border border-on-forest/25 px-3.5 py-2 text-sm font-semibold text-on-forest hover:bg-on-forest/10"
        >
          {mobileNavOpen ? 'Close menu' : 'Menu'}
        </button>
      </header>

      {/* Mobile drawer backdrop */}
      {mobileNavOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileNavOpen(false)}
          className="fixed inset-0 z-30 bg-forest/50 lg:hidden"
        />
      )}

      {/* Side navigation bar */}
      <aside
        id="admin-sidebar"
        className={`fixed inset-y-0 left-0 z-40 w-72 shrink-0 transform transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {logoutMutation.isError && (
          <div role="alert" className="border-b border-danger/30 bg-danger/5 px-6 py-3">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 text-sm text-danger">
              <span>
                Server session could not be revoked (
                {logoutMutation.error instanceof Error
                  ? logoutMutation.error.message
                  : 'network error'}
                ).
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

        <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-6 py-8 sm:py-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
