import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { BrandLogo } from '@/shared/ui/brand-logo';
import { useTranslation } from '@/shared/i18n/i18n';
import { LanguageSwitcher } from '@/shared/i18n/language-switcher';

export function AuthShell({ title, description, children, footer }: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <>
      <div className="auth-shell">
        <aside className="auth-story" aria-label={t('auth.aboutAria')}>
          <img className="auth-story-image" src="/login-snake.png" alt={t('auth.imageAlt')} width={1536} height={1024} />
          <div className="auth-story-shade" aria-hidden="true" />
          <Link to="/" className="auth-brand" aria-label={t('auth.homeAria')}>
            <BrandLogo className="auth-logo" />
            <div>
              <span className="auth-wordmark">{t('app.brand')}</span>
              <span className="mt-0.5 block text-xs tracking-wide text-forest-muted">{t('auth.wordmarkTagline')}</span>
            </div>
          </Link>
          <div className="auth-story-copy">
            <p className="auth-kicker text-lime">{t('auth.storyKicker')}</p>
            <h2 className="auth-story-title">{t('auth.storyTitle1')}<br />{t('auth.storyTitle2')}</h2>
            <p className="auth-story-note">{t('auth.storyNote')}</p>
            <div className="auth-story-footer">
              <span>{t('auth.storyFooter')}</span>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14" /></svg>
            </div>
          </div>
        </aside>
        <section className="auth-panel" aria-labelledby="auth-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link to="/" className="auth-back"><span aria-hidden="true">←</span> {t('auth.backHome')}</Link>
            <LanguageSwitcher />
          </div>
          <div className="auth-panel-content">
            <header className="auth-panel-header">
              <p className="auth-kicker text-primary">{t('auth.kicker')}</p>
              <h1 id="auth-title" className="auth-panel-title">{title}</h1>
              <p className="auth-panel-description">{description}</p>
            </header>
            <div className="auth-fields">{children}</div>
            {footer ? <div className="auth-panel-footer">{footer}</div> : null}
          </div>
          <p className="auth-safety">
            <svg className="mt-0.5 size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z" /><path d="m8 12 3 3 5-6" /></svg>
            {t('auth.safety')}
          </p>
        </section>
      </div>
      <footer className="auth-page-note"><span>{t('auth.pageNote1')}</span><span>{t('auth.pageNote2')}</span></footer>
    </>
  );
}
