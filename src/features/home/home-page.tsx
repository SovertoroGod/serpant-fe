import { Link } from '@tanstack/react-router';
import { useSessionStore } from '@/features/auth/model/session-store';
import { BrandLogo } from '@/shared/ui/brand-logo';
import { useTranslation } from '@/shared/i18n/i18n';
import { LanguageSwitcher } from '@/shared/i18n/language-switcher';
import { AccountMenu } from './components/account-menu';
import { SpeciesGuide } from './components/species-guide';
import { ConservationSection, FirstAidSection, KnowledgeSection, QuestionsSection } from './components/learning-sections';

export function HomePage() {
  const authenticated = useSessionStore((state) => state.status === 'authenticated');
  const { t } = useTranslation();
  return (
    <div className="home-page" id="top">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:block focus:p-4">{t('app.skipToContent')}</a>
      <header className="home-header">
        <div className="home-container home-navigation">
          <Link to="/" className="home-brand" aria-label={t('home.brandAria')}><BrandLogo /><span className="text-xl">{t('app.brand')}<span className="block text-xs font-normal tracking-normal text-muted">{t('app.tagline')}</span></span></Link>
          <nav aria-label={t('app.navAria')} className="order-3 flex w-full flex-wrap justify-center gap-1 border-t border-border/60 pt-3 lg:order-none lg:w-auto lg:border-0 lg:pt-0">
            <a className="home-nav-link" href="#species">{t('home.navSpecies')}</a>
            <Link to="/identify" className="home-nav-link">{t('home.navIdentify')}</Link>
            <a className="home-nav-link" href="#knowledge">{t('home.navLearn')}</a>
            <a className="home-nav-link" href="#conservation">{t('home.navConservation')}</a>
          </nav>
          <div className="flex flex-wrap items-center gap-2">
            <a href="#first-aid" className="home-emergency-link"><svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14" /></svg> {t('home.biteFirstAid')}</a>
            <LanguageSwitcher />
            {authenticated ? <AccountMenu /> : <Link to="/login" className="home-nav-link">{t('nav.signIn')} <span className="ml-2" aria-hidden="true">↗</span></Link>}
          </div>
        </div>
      </header>
      <main id="main-content">
        <div className="home-container">
          <section className="home-hero" aria-labelledby="hero-title">
            <div>
              <span className="home-pill"><span className="size-1.5 rounded-full bg-primary" aria-hidden="true" /> {authenticated ? t('home.welcomeBack') : t('home.heroPill')}</span>
              <h1 id="hero-title" className="home-hero-title">{t('home.heroTitle1')}<br /><em>{t('home.heroTitle2')}</em></h1>
              <p className="home-copy mt-6">{t('home.heroCopy')}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#species" className="home-button">{t('home.exploreSpecies')} <span aria-hidden="true">↗</span></a>
                <Link to="/identify" className="home-button-secondary">{t('home.identifyPhoto')} <span aria-hidden="true">→</span></Link>
                <a href="#knowledge" className="home-button-secondary">{t('home.learnSafe')} <span aria-hidden="true">→</span></a>
              </div>
              <div className="mt-8 flex max-w-md items-start gap-3 border-l-2 border-border pl-4">
                <p className="text-xs leading-relaxed text-muted"><strong className="font-semibold text-foreground">{t('home.observeStrong')}</strong> {t('home.observeRest')}</p>
              </div>
            </div>
            <div className="home-hero-visual">
              <div className="home-hero-frame">
                <img src="/login-snake.png" alt={t('home.heroImageAlt')} className="home-hero-image" width={1536} height={1024} fetchPriority="high" />
                <p className="home-image-note">{t('home.imageNote')}<br /><span className="text-forest-muted">{t('home.imageNoteSub')}</span></p>
              </div>
              <div className="home-orbit-label" aria-hidden="true">{t('home.orbitLine1')}<br />{t('home.orbitLine2')}<br />{t('home.orbitLine3')}</div>
              <div className="home-hero-caption"><span>{t('home.fieldNotes')}</span><span>{t('home.motto')}</span></div>
            </div>
          </section>
          <div className="home-mission-strip" aria-label={t('home.missionLabel')}>
            <div className="home-mission-item"><span className="home-mission-number">06</span><div><p className="home-mission-title">{t('home.mission1Title')}</p><p className="home-mission-text">{t('home.mission1Text')}</p></div></div>
            <div className="home-mission-item"><span className="home-mission-number">01</span><div><p className="home-mission-title">{t('home.mission2Title')}</p><p className="home-mission-text">{t('home.mission2Text')}</p></div></div>
            <div className="home-mission-item"><svg className="size-8 shrink-0 text-primary" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z" /><path d="m8 12 3 3 5-6" /></svg><div><p className="home-mission-title">{t('home.mission3Title')}</p><p className="home-mission-text">{t('home.mission3Text')}</p></div></div>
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
          <Link to="/" className="home-brand"><BrandLogo className="size-8" /><span>{t('app.brand')}</span></Link>
          <p className="max-w-sm text-xs leading-relaxed text-muted">{t('home.footerNote')}<br />{t('home.footerNote2')}</p>
          <a href="#top" className="home-nav-link">{t('home.backToTop')} <span className="ml-2" aria-hidden="true">↑</span></a>
        </div>
      </footer>
    </div>
  );
}
