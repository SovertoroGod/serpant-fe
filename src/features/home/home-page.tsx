import { Link } from '@tanstack/react-router';
import { useSessionStore } from '@/features/auth/model/session-store';
import { BrandLogo } from '@/shared/ui/brand-logo';
import { AccountMenu } from './components/account-menu';
import { SpeciesGuide } from './components/species-guide';
import { ConservationSection, FirstAidSection, KnowledgeSection, QuestionsSection } from './components/learning-sections';

export function HomePage() {
  const authenticated = useSessionStore((state) => state.status === 'authenticated');
  return (
    <div className="home-page" id="top">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:block focus:p-4">Skip to content</a>
      <header className="home-header">
        <div className="home-container home-navigation">
          <Link to="/" className="home-brand" aria-label="Serpent Snap home"><BrandLogo /><span className="text-xl">Serpent Snap<span className="block text-xs font-normal tracking-normal text-muted">Know more. Fear less.</span></span></Link>
          <nav aria-label="Main navigation" className="order-3 flex w-full flex-wrap justify-center gap-1 border-t border-border/60 pt-3 lg:order-none lg:w-auto lg:border-0 lg:pt-0">
            <a className="home-nav-link" href="#species">Species guide</a>
            <Link to="/identify" className="home-nav-link">Identify a snake</Link>
            <a className="home-nav-link" href="#knowledge">Learn</a>
            <a className="home-nav-link" href="#conservation">Conservation</a>
          </nav>
          <div className="flex items-center gap-2">
            <a href="#first-aid" className="home-emergency-link"><svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14" /></svg> Bite first aid</a>
            {authenticated ? <AccountMenu /> : <Link to="/login" className="home-nav-link">Sign in <span className="ml-2" aria-hidden="true">↗</span></Link>}
          </div>
        </div>
      </header>
      <main id="main-content">
        <div className="home-container">
          <section className="home-hero" aria-labelledby="hero-title">
            <div>
              <span className="home-pill"><span className="size-1.5 rounded-full bg-primary" aria-hidden="true" /> {authenticated ? 'Welcome back to the wild' : 'Your guide to a wilder world'}</span>
              <h1 id="hero-title" className="home-hero-title">Understand snakes.<br /><em>Protect life.</em></h1>
              <p className="home-copy mt-6">Every snake has a role in nature. Get to know six remarkable snakes, learn what to do after a bite, and discover how we can live safely alongside them.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#species" className="home-button">Explore the species <span aria-hidden="true">↗</span></a>
                <Link to="/identify" className="home-button-secondary">Identify a photo <span aria-hidden="true">→</span></Link>
                <a href="#knowledge" className="home-button-secondary">Learn to stay safe <span aria-hidden="true">→</span></a>
              </div>
              <div className="mt-8 flex max-w-md items-start gap-3 border-l-2 border-border pl-4">
                <p className="text-xs leading-relaxed text-muted"><strong className="font-semibold text-foreground">Observe, never handle.</strong> This guide supports learning—not medical care or a guarantee that a snake is safe.</p>
              </div>
            </div>
            <div className="home-hero-visual">
              <div className="home-hero-frame">
                <img src="/login-snake.png" alt="An illustrative green snake resting on a branch in a forest" className="home-hero-image" width={1536} height={1024} fetchPriority="high" />
                <p className="home-image-note">A closer look at the wild.<br /><span className="text-forest-muted">AI-generated artwork · not an identification reference</span></p>
              </div>
              <div className="home-orbit-label" aria-hidden="true">Wildlife<br />worth<br />protecting</div>
              <div className="home-hero-caption"><span>FIELD NOTES / SERPENT SNAP</span><span>Learn. Respect. Coexist.</span></div>
            </div>
          </section>
          <div className="home-mission-strip" aria-label="Explore Serpent Snap">
            <div className="home-mission-item"><span className="home-mission-number">06</span><div><p className="home-mission-title">Snakes to get to know</p><p className="home-mission-text">The six categories in our field guide</p></div></div>
            <div className="home-mission-item"><span className="home-mission-number">01</span><div><p className="home-mission-title">Shared ecosystem</p><p className="home-mission-text">Small choices make coexistence possible</p></div></div>
            <div className="home-mission-item"><svg className="size-8 shrink-0 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z" /><path d="m8 12 3 3 5-6" /></svg><div><p className="home-mission-title">Safety comes first</p><p className="home-mission-text">Bite guidance without a sign-in barrier</p></div></div>
          </div>
        </div>
        <SpeciesGuide />
        <KnowledgeSection />
        <FirstAidSection />
        <ConservationSection />
        <QuestionsSection />
      </main>
      <footer className="home-footer">
        <div className="home-container flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <Link to="/" className="home-brand"><BrandLogo className="size-8" /><span>Serpent Snap</span></Link>
          <p className="max-w-sm text-xs leading-relaxed text-muted">Built for understanding. Inspired by nature.<br />Educational information—not expert identification or medical advice.</p>
          <a href="#top" className="home-nav-link">Back to top <span className="ml-2" aria-hidden="true">↑</span></a>
        </div>
      </footer>
    </div>
  );
}
