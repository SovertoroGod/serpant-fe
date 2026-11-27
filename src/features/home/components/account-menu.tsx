import { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useLogoutMutation } from '@/features/auth/api/auth-queries';
import { useSessionStore } from '@/features/auth/model/session-store';
import { useTranslation } from '@/shared/i18n/i18n';

export function AccountMenu() {
  const email = useSessionStore((state) => state.email);
  const logout = useLogoutMutation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const initial = (email?.trim().charAt(0) ?? '?').toUpperCase();

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  async function handleSignOut() {
    setOpen(false);
    try {
      await logout.mutateAsync();
    } finally {
      // The session is cleared locally even if server revocation fails.
      await navigate({ to: '/', replace: true });
    }
  }

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={email ? t('nav.accountMenuFor', { email }) : t('nav.accountMenu')}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="flex size-10 items-center justify-center rounded-full border border-border bg-primary text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span aria-hidden="true">{initial}</span>
      </button>

      {open ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={t('nav.account')}
          className="absolute right-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-border bg-surface shadow-lg"
        >
          {email ? (
            <p className="truncate border-b border-border/70 px-4 py-3 text-xs text-muted" title={email}>
              {email}
            </p>
          ) : null}
          <div className="p-2">
            <Link
              to="/account"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-forest transition-colors hover:bg-accent"
            >
              {t('nav.account')}
            </Link>
            <button
              type="button"
              role="menuitem"
              disabled={logout.isPending}
              onClick={() => void handleSignOut()}
              className="mt-1 block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-warning-ink transition-colors hover:bg-warning-surface disabled:opacity-60"
            >
              {logout.isPending ? t('nav.signingOut') : t('nav.signOut')}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
