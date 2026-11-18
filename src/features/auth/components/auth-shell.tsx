import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { BrandLogo } from '@/shared/ui/brand-logo';

export function AuthShell({ title, description, children, footer }: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <>
      <div className="auth-shell">
        <aside className="auth-story" aria-label="About Serpent Snap">
          <img className="auth-story-image" src="/login-snake.png" alt="Green snake resting on a forest branch" width={1536} height={1024} />
          <div className="auth-story-shade" aria-hidden="true" />
          <Link to="/" className="auth-brand" aria-label="Serpent Snap home">
            <BrandLogo className="auth-logo" />
            <div>
              <span className="auth-wordmark">Serpent Snap</span>
              <span className="mt-0.5 block text-xs tracking-wide text-forest-muted">A closer look at the wild.</span>
            </div>
          </Link>
          <div className="auth-story-copy">
            <p className="auth-kicker text-lime">Curiosity meets conservation</p>
            <h2 className="auth-story-title">Every pattern.<br />A different story.</h2>
            <p className="auth-story-note">Explore the remarkable world of snakes through image-based species identification.</p>
            <div className="auth-story-footer">
              <span>Observe. Understand. Respect.</span>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M5 19 19 5M5 5h14v14" /></svg>
            </div>
          </div>
        </aside>
        <section className="auth-panel" aria-labelledby="auth-title">
          <Link to="/" className="auth-back"><span aria-hidden="true">←</span> Back to home</Link>
          <div className="auth-panel-content">
            <header className="auth-panel-header">
              <p className="auth-kicker text-primary">Your field companion</p>
              <h1 id="auth-title" className="auth-panel-title">{title}</h1>
              <p className="auth-panel-description">{description}</p>
            </header>
            <div className="auth-fields">{children}</div>
            {footer ? <div className="auth-panel-footer">{footer}</div> : null}
          </div>
          <p className="auth-safety">
            <svg className="mt-0.5 size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z" /><path d="m8 12 3 3 5-6" /></svg>
            Observe from a distance. Never handle a snake to identify it.
          </p>
        </section>
      </div>
      <footer className="auth-page-note"><span>Serpent Snap · Snake species identification</span><span>A little curiosity. A lot of respect for nature.</span></footer>
    </>
  );
}
