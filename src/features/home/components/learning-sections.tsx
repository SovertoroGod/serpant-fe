const lessons = [
  { number: '01', title: 'Look. Don’t get closer.', text: 'Keep your distance, give the snake a way to leave, and keep children and pets away. Never approach for a better photograph.', detail: 'If you encounter a snake indoors, leave the area and contact a trained local wildlife responder. Do not try to catch or relocate it yourself.' },
  { number: '02', title: 'Patterns aren’t proof.', text: 'Colour, markings, and head shape can be misleading. Similar-looking snakes may belong to very different species.', detail: 'Lighting, age, posture, and image quality can change appearance. A model prediction or a field-guide illustration cannot tell you that a snake is safe to handle.' },
  { number: '03', title: 'Small habits. Safer encounters.', text: 'Wear sturdy footwear outdoors, use a torch after dark, and look before reaching into vegetation or hidden spaces.', detail: 'Keep paths clear and store food and rubbish securely to discourage rodents. Avoid putting bare hands into holes, wood piles, or places you cannot see.' },
];

export function KnowledgeSection() {
  return (
    <section id="knowledge" className="home-section home-knowledge" aria-labelledby="knowledge-title">
      <div className="home-container">
        <p className="home-eyebrow">Knowledge hub / 02</p>
        <div className="mt-4 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <h2 id="knowledge-title" className="home-heading">A little knowledge.<br />A safer encounter.</h2>
          <p className="home-copy lg:max-w-xs">Understanding snakes starts with giving them space. These habits are a good place to begin.</p>
        </div>
        <div className="home-feature-grid">
          {lessons.map((lesson) => (
            <article key={lesson.number} className="home-feature">
              <span className="home-feature-icon font-serif text-xl" aria-hidden="true">{lesson.number}</span>
              <h3 className="text-xl font-semibold tracking-tight">{lesson.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted">{lesson.text}</p>
              <details className="mt-5 border-t border-border pt-4">
                <summary className="cursor-pointer text-sm font-semibold text-primary">Keep learning</summary>
                <p className="mt-3 text-sm leading-relaxed text-muted">{lesson.detail}</p>
              </details>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

const firstAid = [
  { title: 'Get urgent medical help.', text: 'Arrange immediate transport to the nearest suitable medical facility. Do not wait for symptoms or for a species identification.' },
  { title: 'Keep the person still.', text: 'Reassure them and keep movement to a minimum. Immobilize the bitten limb; avoid making the person walk if they can be safely carried.' },
  { title: 'Leave the snake alone.', text: 'Do not try to catch, kill, or bring it to the hospital. Follow instructions from emergency responders and medical staff.' },
];

export function FirstAidSection() {
  return (
    <section id="first-aid" className="home-container home-section" aria-labelledby="first-aid-title">
      <div className="home-aid-panel">
        <p className="home-eyebrow text-warning-ink">Snakebite first aid / 03</p>
        <div className="mt-4 grid gap-5 lg:grid-cols-2 lg:gap-12">
          <h2 id="first-aid-title" className="home-heading">A bite is an emergency.<br />Don’t wait to identify.</h2>
          <div className="space-y-3">
            <p className="font-semibold text-warning-ink">Suspected snakebite? Seek emergency medical care now.</p>
            <p className="text-sm leading-relaxed text-muted">This is general first-aid information, not medical diagnosis or a substitute for professional care. Use your local emergency service; numbers vary by location.</p>
          </div>
        </div>
        <ol className="mt-8 grid gap-4 lg:grid-cols-3">
          {firstAid.map((step, index) => <li className="home-aid-step" key={step.title}>
            <span className="font-serif text-2xl text-warning-ink" aria-hidden="true">0{index + 1}</span>
            <div><h3 className="font-semibold">{step.title}</h3><p className="mt-2 text-sm leading-relaxed text-muted">{step.text}</p></div>
          </li>)}
        </ol>
        <div className="mt-6 rounded-2xl border border-warning-ink/20 p-5 text-sm leading-relaxed">
          <strong className="text-warning-ink">Do not cut or suck the wound, apply a tight tourniquet, or use traditional remedies.</strong>
          <p className="mt-2 text-muted">These measures can cause harm and delay effective treatment.</p>
        </div>
        <a className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-warning-ink underline underline-offset-4" href="https://www.who.int/teams/control-of-neglected-tropical-diseases/snakebite-envenoming/treatment" target="_blank" rel="noreferrer">Read WHO treatment guidance <span aria-hidden="true">↗</span><span className="sr-only"> (opens in a new tab)</span></a>
      </div>
    </section>
  );
}

export function ConservationSection() {
  return (
    <section id="conservation" className="home-container home-section pt-0" aria-labelledby="conservation-title">
      <div className="home-conservation">
        <div className="home-conservation-grid">
          <img className="home-conservation-image" src="/forest-habitat.png" alt="Sunlight reaching ferns on a lush forest floor" width={1536} height={1024} loading="lazy" />
          <div className="home-conservation-copy">
            <p className="home-eyebrow text-lime">Coexistence / 04</p>
            <h2 id="conservation-title" className="home-heading mt-5">Their home.<br />Our shared future.</h2>
            <p className="mt-5 text-base leading-relaxed text-forest-muted">Snakes are both predators and prey. Protecting their habitats helps protect the wider web of life around us.</p>
            <ul className="mt-8 space-y-5 text-sm">
              {['Leave wild snakes in the wild. Never collect or buy them as souvenirs.', 'Protect natural cover and habitats. Do not disturb nests or shelters.', 'Choose trained wildlife help over killing or attempting a rescue yourself.'].map((text, i) => <li key={text} className="flex gap-4 border-t border-on-forest/15 pt-4"><span className="text-lime" aria-hidden="true">0{i + 1}</span><span className="leading-relaxed">{text}</span></li>)}
            </ul>
            <a href="#knowledge" className="mt-8 inline-flex min-h-11 items-center gap-3 font-semibold text-lime underline underline-offset-4">Learn to coexist <span aria-hidden="true">↗</span></a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function QuestionsSection() {
  return (
    <section className="home-container pb-16 sm:pb-24" aria-labelledby="questions-title">
      <div className="grid gap-8 lg:grid-cols-3">
        <div><p className="home-eyebrow">Good questions</p><h2 id="questions-title" className="mt-4 text-3xl font-semibold tracking-tight">Know the limits.<br />Stay curious.</h2></div>
        <div className="lg:col-span-2">
          <details className="home-faq"><summary>Can I upload a photo for identification?</summary><p>Yes, on the Identify page. The trained model suggests one of six categories plus an unknown class, and it rejects photos it is not confident about. Treat the result as a hint only: never use it to decide whether a snake is safe to approach or handle, and seek urgent medical care after any suspected bite.</p></details>
          <details className="home-faq"><summary>Does “non-venomous” mean safe to handle?</summary><p>No. Any snake may bite when threatened, and large constrictors can cause serious injury. Never handle a wild snake, regardless of a guide entry or a model prediction.</p></details>
          <details className="home-faq"><summary>Does the guide cover every local snake?</summary><p>No. These six entries reflect the project’s model categories, not a complete regional checklist or a ranking of the most common snakes. “Cobra” is a broad category; an exact species cannot be inferred from that label alone.</p></details>
        </div>
      </div>
    </section>
  );
}
