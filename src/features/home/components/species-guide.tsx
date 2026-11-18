import { useRef, useState } from 'react';
import { species } from '../data/species';

type VenomFilter = 'all' | 'venomous' | 'non-venomous';

const filters: { value: VenomFilter; label: string }[] = [
  { value: 'all', label: 'All species' },
  { value: 'venomous', label: 'Venomous' },
  { value: 'non-venomous', label: 'Non-venomous' },
];

export function SpeciesGuide() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<VenomFilter>('all');
  const searchRef = useRef<HTMLInputElement>(null);
  const normalizedQuery = query.trim().toLowerCase().replace(/[’']/g, '');
  const visibleSpecies = species.filter((snake) => {
    const names = `${snake.commonName} ${snake.scientificName} ${snake.label} ${snake.label.replace(/_/g, ' ')}`;
    const matchesName = names.toLowerCase().replace(/[’']/g, '').includes(normalizedQuery);
    const matchesVenom = filter === 'all' || snake.venomous === (filter === 'venomous');
    return matchesName && matchesVenom;
  });

  function resetFilters() {
    setQuery('');
    setFilter('all');
    searchRef.current?.focus();
  }

  return (
    <section id="species" className="home-section bg-auth-canvas" aria-labelledby="species-heading">
      <div className="home-container">
        <header className="max-w-2xl">
          <p className="home-eyebrow text-primary">FIELD GUIDE / 01</p>
          <h2 id="species-heading" className="home-heading mt-4 text-forest">
            Six snakes. A world to understand.
          </h2>
          <p className="home-copy mt-5 text-muted">
            Get to know the six labels our model recognizes, from powerful constrictors to
            hood-spreading cobras. A little understanding begins with a respectful distance.
          </p>
        </header>

        <div className="mt-8 rounded-2xl border border-border/60 bg-surface p-5 text-sm leading-relaxed text-muted">
          <p>
            <strong className="font-semibold text-foreground">Learn, don’t identify by illustration.</strong>{' '}
            All images are AI-generated illustrations, not a reliable identification reference.
            Appearance alone cannot establish safety. Never handle a snake, even one described
            as non-venomous. Snakebites require urgent medical care; do not wait for identification.
          </p>
        </div>

        <div className="mt-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="w-full lg:max-w-sm">
            <label htmlFor="species-search" className="mb-2 block text-sm font-medium text-foreground">
              Search by name
            </label>
            <input
              ref={searchRef}
              id="species-search"
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Try a common or scientific name"
              aria-controls="species-results"
              className="min-h-12 w-full rounded-xl border border-border bg-surface px-4 text-sm text-foreground placeholder:text-muted focus:border-primary"
            />
          </div>
          <div role="group" aria-label="Filter by venom status" className="flex flex-wrap gap-2">
            {filters.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={filter === option.value}
                aria-controls="species-results"
                onClick={() => setFilter(option.value)}
                className={`min-h-11 rounded-full border px-5 py-2.5 text-sm font-medium transition-colors ${
                  filter === option.value
                    ? 'border-forest bg-forest text-on-forest'
                    : 'border-border bg-surface text-foreground hover:border-primary hover:bg-accent'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <p role="status" aria-live="polite" aria-atomic="true" className="my-5 text-sm text-muted">
          Showing {visibleSpecies.length} of {species.length} field guide entries
        </p>

        <div id="species-results" className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {visibleSpecies.map((snake) => (
            <article key={snake.label} className="min-w-0 rounded-2xl border border-border/60 bg-surface">
              <div className="flex items-center justify-between gap-3 px-5 pt-5">
                <span className="text-xs font-medium tabular-nums tracking-widest text-muted" aria-label={`Entry ${snake.artIndex + 1}`}>
                  {String(snake.artIndex + 1).padStart(2, '0')}
                </span>
                <span className={`rounded-full px-3 py-1 text-xs font-medium ${snake.venomous ? 'bg-danger/10 text-danger' : 'bg-primary/10 text-primary'}`}>
                  {snake.venomous ? 'Venomous' : 'Non-venomous'}
                </span>
              </div>
              <div
                role="img"
                aria-label={`Illustration of ${snake.commonName}; not an identification reference`}
                data-art={snake.artIndex}
                className="home-species-art mx-5 mt-4 rounded-xl"
              />
              <div className="p-5 sm:p-6">
                <h3 className="text-xl font-semibold tracking-tight text-forest">{snake.commonName}</h3>
                <p className="mt-1 text-sm italic text-muted">{snake.scientificName}</p>
                <p className="mt-4 text-sm leading-relaxed text-muted">{snake.description}</p>
                <details className="mt-5 border-t border-border/60 pt-2">
                  <summary className="min-h-11 cursor-pointer rounded-md py-3 text-sm font-medium text-primary hover:text-forest">
                    Meet this snake<span className="sr-only">: {snake.commonName}</span>
                  </summary>
                  <dl className="space-y-4 pb-1 pt-2 text-sm leading-relaxed">
                    <div>
                      <dt className="font-medium text-foreground">Habitat</dt>
                      <dd className="mt-1 text-muted">{snake.habitat}</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-foreground">Safe coexistence</dt>
                      <dd className="mt-1 text-muted">{snake.coexistence}</dd>
                    </div>
                  </dl>
                </details>
              </div>
            </article>
          ))}
          {visibleSpecies.length === 0 && (
            <div className="col-span-full rounded-2xl border border-border bg-surface px-6 py-12 text-center">
              <h3 className="text-xl font-semibold text-forest">No snakes match your search.</h3>
              <p className="mt-2 text-sm text-muted">Try another name or explore all six entries.</p>
              <button type="button" onClick={resetFilters} className="home-button home-button-secondary mt-6 min-h-11">
                Reset filters
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
