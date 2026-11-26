import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { publicSpeciesQueryOptions } from '../api/species-api';
import type { VenomFilter } from '@/features/admin/model/admin-types';

const filters: { value: VenomFilter; label: string }[] = [
  { value: 'all', label: 'All species' },
  { value: 'venomous', label: 'Venomous' },
  { value: 'non-venomous', label: 'Non-venomous' },
];

export function SpeciesGuide() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<VenomFilter>('all');
  const [page, setPage] = useState(1);
  const perPage = 6;
  const searchRef = useRef<HTMLInputElement>(null);

  const speciesQuery = useQuery(
    publicSpeciesQueryOptions({ q: query, venomous: filter, page, perPage }),
  );
  const data = speciesQuery.data;
  const cards = data?.cards ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 0;

  function handleSearchChange(value: string) {
    setQuery(value);
    setPage(1);
  }

  function handleFilterChange(next: VenomFilter) {
    setFilter(next);
    setPage(1);
  }

  function resetFilters() {
    setQuery('');
    setFilter('all');
    setPage(1);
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
            <strong className="font-semibold text-foreground">Learn, don't identify by illustration.</strong>{' '}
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
              onChange={(event) => handleSearchChange(event.target.value)}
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
                onClick={() => handleFilterChange(option.value)}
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

        {speciesQuery.isPending ? (
          <div id="species-results" role="status" aria-live="polite" className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            <p className="sr-only">Loading field guide entries…</p>
            {[0, 1, 2, 3, 4, 5].map((slot) => (
              <div
                key={slot}
                aria-hidden="true"
                className="h-96 animate-pulse rounded-2xl border border-border/60 bg-surface p-5"
              >
                <div className="h-4 w-24 rounded bg-border/60" />
                <div className="mt-4 h-44 rounded-xl bg-border/40" />
                <div className="mt-5 h-5 w-40 rounded bg-border/60" />
                <div className="mt-3 h-4 w-full rounded bg-border/40" />
                <div className="mt-2 h-4 w-3/4 rounded bg-border/40" />
              </div>
            ))}
          </div>
        ) : speciesQuery.isError ? (
          <div
            id="species-results"
            role="alert"
            className="mt-8 rounded-2xl border border-danger/30 bg-surface px-6 py-12 text-center"
          >
            <h3 className="text-xl font-semibold text-forest">Unable to load field guide entries.</h3>
            <p className="mt-2 text-sm text-muted">
              {speciesQuery.error instanceof Error
                ? speciesQuery.error.message
                : 'Please check your connection and try again.'}
            </p>
            <button
              type="button"
              onClick={() => void speciesQuery.refetch()}
              className="home-button home-button-secondary mt-6 min-h-11"
            >
              Try again
            </button>
          </div>
        ) : cards.length === 0 ? (
          <div
            id="species-results"
            className="mt-8 rounded-2xl border border-border bg-surface px-6 py-12 text-center"
          >
            <h3 className="text-xl font-semibold text-forest">
              {total === 0 && !query && filter === 'all'
                ? 'No field guide entries published yet.'
                : 'No snakes match your search.'}
            </h3>
            <p className="mt-2 text-sm text-muted">
              {total === 0 && !query && filter === 'all'
                ? 'Species guide cards will appear here once they are added.'
                : 'Try another name or explore all six entries.'}
            </p>
            {(query || filter !== 'all') && (
              <button type="button" onClick={resetFilters} className="home-button home-button-secondary mt-6 min-h-11">
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="my-5 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
              <p role="status" aria-live="polite" aria-atomic="true">
                Showing {cards.length} of {total} field guide entries
                {speciesQuery.isFetching ? ' · Updating…' : ''}
              </p>
            </div>

            <div id="species-results" className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {cards.map((snake) => (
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
                    <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-muted">{snake.description}</p>
                    {snake.caveat && (
                      <p className="mt-3 rounded-lg bg-accent/60 px-3 py-2 text-xs leading-relaxed text-foreground">
                        {snake.caveat}
                      </p>
                    )}
                    <details className="mt-5 border-t border-border/60 pt-2">
                      <summary className="min-h-11 cursor-pointer rounded-md py-3 text-sm font-medium text-primary hover:text-forest">
                        Meet this snake<span className="sr-only">: {snake.commonName}</span>
                      </summary>
                      <dl className="space-y-4 pb-1 pt-2 text-sm leading-relaxed">
                        <div>
                          <dt className="font-medium text-foreground">Habitat</dt>
                          <dd className="mt-1 whitespace-pre-line text-muted">{snake.habitat}</dd>
                        </div>
                        <div>
                          <dt className="font-medium text-foreground">Safe coexistence</dt>
                          <dd className="mt-1 whitespace-pre-line text-muted">{snake.coexistence}</dd>
                        </div>
                      </dl>
                    </details>
                  </div>
                </article>
              ))}
            </div>

            {totalPages > 1 && (
              <nav
                aria-label="Field guide pagination"
                className="mt-8 flex flex-wrap items-center justify-center gap-2"
              >
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="min-h-11 rounded-full border border-border bg-surface px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-45"
                >
                  Previous
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNumber) => (
                  <button
                    key={pageNumber}
                    type="button"
                    aria-current={page === pageNumber ? 'page' : undefined}
                    onClick={() => setPage(pageNumber)}
                    className={`min-h-11 min-w-11 rounded-full border px-4 py-2.5 text-sm font-medium transition-colors ${
                      page === pageNumber
                        ? 'border-forest bg-forest text-on-forest'
                        : 'border-border bg-surface text-foreground hover:border-primary hover:bg-accent'
                    }`}
                  >
                    {pageNumber}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="min-h-11 rounded-full border border-border bg-surface px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-45"
                >
                  Next
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </section>
  );
}
