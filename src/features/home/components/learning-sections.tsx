import { useTranslation } from '@/shared/i18n/i18n';

const lessonNumbers = ['1', '2', '3'] as const;

export function KnowledgeSection() {
  const { t } = useTranslation();
  return (
    <section id="knowledge" className="home-section home-knowledge" aria-labelledby="knowledge-title">
      <div className="home-container">
        <p className="home-eyebrow">{t('learn.eyebrow')}</p>
        <div className="mt-4 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <h2 id="knowledge-title" className="home-heading">{t('learn.title1')}<br />{t('learn.title2')}</h2>
          <p className="home-copy lg:max-w-xs">{t('learn.intro')}</p>
        </div>
        <div className="home-feature-grid">
          {lessonNumbers.map((number) => (
            <article key={number} className="home-feature">
              <span className="home-feature-icon font-serif text-xl" aria-hidden="true">0{number}</span>
              <h3 className="text-xl font-semibold tracking-tight">{t(`learn.${number}.title`)}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted">{t(`learn.${number}.text`)}</p>
              <details className="mt-5 border-t border-border pt-4">
                <summary className="cursor-pointer text-sm font-semibold text-primary">{t('learn.keepLearning')}</summary>
                <p className="mt-3 text-sm leading-relaxed text-muted">{t(`learn.${number}.detail`)}</p>
              </details>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const firstAidSteps = ['1', '2', '3'] as const;
const conservationItems = ['1', '2', '3'] as const;
const faqItems = ['1', '2', '3'] as const;

export function FirstAidSection() {
  const { t } = useTranslation();
  return (
    <section id="first-aid" className="home-container home-section" aria-labelledby="first-aid-title">
      <div className="home-aid-panel">
        <p className="home-eyebrow text-warning-ink">{t('aid.eyebrow')}</p>
        <div className="mt-4 grid gap-5 lg:grid-cols-2 lg:gap-12">
          <h2 id="first-aid-title" className="home-heading">{t('aid.title1')}<br />{t('aid.title2')}</h2>
          <div className="space-y-3">
            <p className="font-semibold text-warning-ink">{t('aid.urgent')}</p>
            <p className="text-sm leading-relaxed text-muted">{t('aid.note')}</p>
          </div>
        </div>
        <ol className="mt-8 grid gap-4 lg:grid-cols-3">
          {firstAidSteps.map((number, index) => <li className="home-aid-step" key={number}>
            <span className="font-serif text-2xl text-warning-ink" aria-hidden="true">0{index + 1}</span>
            <div><h3 className="font-semibold">{t(`aid.${number}.title`)}</h3><p className="mt-2 text-sm leading-relaxed text-muted">{t(`aid.${number}.text`)}</p></div>
          </li>)}
        </ol>
        <div className="mt-6 rounded-2xl border border-warning-ink/20 p-5 text-sm leading-relaxed">
          <strong className="text-warning-ink">{t('aid.dontStrong')}</strong>
          <p className="mt-2 text-muted">{t('aid.dontText')}</p>
        </div>
        <a className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-warning-ink underline underline-offset-4" href="https://www.who.int/teams/control-of-neglected-tropical-diseases/snakebite-envenoming/treatment" target="_blank" rel="noreferrer">{t('aid.whoLink')} <span aria-hidden="true">↗</span><span className="sr-only"> {t('app.openInNewTab')}</span></a>
      </div>
    </section>
  );
}

export function ConservationSection() {
  const { t } = useTranslation();
  return (
    <section id="conservation" className="home-container home-section pt-0" aria-labelledby="conservation-title">
      <div className="home-conservation">
        <div className="home-conservation-grid">
          <img className="home-conservation-image" src="/forest-habitat.png" alt={t('conservation.imageAlt')} width={1536} height={1024} loading="lazy" />
          <div className="home-conservation-copy">
            <p className="home-eyebrow text-lime">{t('conservation.eyebrow')}</p>
            <h2 id="conservation-title" className="home-heading mt-5">{t('conservation.title1')}<br />{t('conservation.title2')}</h2>
            <p className="mt-5 text-base leading-relaxed text-forest-muted">{t('conservation.intro')}</p>
            <ul className="mt-8 space-y-5 text-sm">
              {conservationItems.map((number, i) => <li key={number} className="flex gap-4 border-t border-on-forest/15 pt-4"><span className="text-lime" aria-hidden="true">0{i + 1}</span><span className="leading-relaxed">{t(`conservation.item${number}`)}</span></li>)}
            </ul>
            <a href="#knowledge" className="mt-8 inline-flex min-h-11 items-center gap-3 font-semibold text-lime underline underline-offset-4">{t('conservation.learn')} <span aria-hidden="true">↗</span></a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function QuestionsSection() {
  const { t } = useTranslation();
  return (
    <section className="home-container pb-16 sm:pb-24" aria-labelledby="questions-title">
      <div className="grid gap-8 lg:grid-cols-3">
        <div><p className="home-eyebrow">{t('faq.eyebrow')}</p><h2 id="questions-title" className="mt-4 text-3xl font-semibold tracking-tight">{t('faq.title1')}<br />{t('faq.title2')}</h2></div>
        <div className="lg:col-span-2">
          {faqItems.map((number) => (
            <details key={number} className="home-faq"><summary>{t(`faq.${number}.q`)}</summary><p>{t(`faq.${number}.a`)}</p></details>
          ))}
        </div>
      </div>
    </section>
  );
}
