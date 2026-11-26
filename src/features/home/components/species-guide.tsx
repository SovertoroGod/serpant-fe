import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { publicSpeciesQueryOptions, type PublicSpeciesCard } from '../api/species-api';
import type { VenomFilter } from '@/features/admin/model/admin-types';
import { SpeciesDetailModal } from './species-detail-modal';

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
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeSnake, setActiveSnake] = useState<PublicSpeciesCard | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [interacting, setInteracting] = useState(false);
  const [inView, setInView] = useState(true);
  const closeDetail = useCallback(() => setActiveSnake(null), []);

  const speciesQuery = useQuery(
    publicSpeciesQueryOptions({ q: query, venomous: filter, page, perPage }),
  );
  const data = speciesQuery.data;
  const cards = data?.cards ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 0;

  // Cards near the middle of the viewport are drawn larger, so the carousel
  // reads like a coverflow strip instead of a flat row.
  const syncCarousel = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    setCanScrollPrev(track.scrollLeft > 4);
    setCanScrollNext(track.scrollLeft + track.clientWidth < track.scrollWidth - 4);
    const max = track.scrollWidth - track.clientWidth;
    setScrollProgress(max > 0 ? Math.min(1, Math.max(0, track.scrollLeft / max)) : 0);

    const viewportCenter = track.scrollLeft + track.clientWidth / 2;
    for (const slide of track.querySelectorAll<HTMLElement>('[data-slide]')) {
      const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
      const distance = Math.min(
        1,
        Math.abs(slideCenter - viewportCenter) / Math.max(1, slide.offsetWidth),
      );
      slide.style.transform = `scale(${(1 - distance * 0.15).toFixed(3)})`;
      slide.style.opacity = (1 - distance * 0.22).toFixed(3);
    }
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    syncCarousel();
    track.addEventListener('scroll', syncCarousel, { passive: true });
    window.addEventListener('resize', syncCarousel);
    return () => {
      track.removeEventListener('scroll', syncCarousel);
      window.removeEventListener('resize', syncCarousel);
    };
  }, [syncCarousel, cards.length]);

  // A new search, filter, or page starts the carousel over at the first card.
  useEffect(() => {
    trackRef.current?.scrollTo({ left: 0, behavior: 'auto' });
  }, [query, filter, page]);

  const scrollCarousel = useCallback((direction: -1 | 1, wrapToStart = false) => {
    const track = trackRef.current;
    if (!track) return;
    const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    if (wrapToStart && direction === 1 && atEnd) {
      track.scrollTo({ left: 0, behavior: 'smooth' });
      return;
    }
    const slide = track.querySelector<HTMLElement>('[data-slide]');
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    const step = (slide?.offsetWidth ?? track.clientWidth) + gap;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({ left: step * direction, behavior: reduceMotion ? 'auto' : 'smooth' });
  }, []);

  // Rotation only runs while the carousel is on screen, so a visitor reading
  // further down the page never sees the cards shift behind their back.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.25 },
    );
    observer.observe(stage);
    return () => observer.disconnect();
  }, [cards.length]);

  // Auto-advance one card at a time; pausing on hover, focus, an open modal,
  // off-screen placement, reduced-motion preference, or the pause control.
  useEffect(() => {
    if (!autoRotate || interacting || activeSnake || !inView || cards.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => scrollCarousel(1, true), 4200);
    return () => window.clearInterval(timer);
  }, [autoRotate, interacting, activeSnake, inView, cards.length, scrollCarousel]);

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
            <div className="my-6 flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-2">
                <p role="status" aria-live="polite" aria-atomic="true" className="text-sm text-muted">
                  Showing {cards.length} of {total} field guide entries
                  {speciesQuery.isFetching ? ' · Updating…' : ''}
                </p>
                <div
                  aria-hidden="true"
                  className={`h-1 w-40 overflow-hidden rounded-full bg-border/70 transition-opacity duration-300 ${
                    scrollProgress > 0 ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-200 ease-out"
                    style={{ width: `${Math.round(scrollProgress * 100)}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAutoRotate((value) => !value)}
                  aria-pressed={autoRotate}
                  aria-label={autoRotate ? 'Pause automatic carousel rotation' : 'Resume automatic carousel rotation'}
                  className="inline-flex size-12 items-center justify-center rounded-full border border-white/70 bg-white/55 text-forest shadow-sm backdrop-blur-md transition-colors hover:bg-white/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-auth-canvas"
                >
                  {autoRotate ? (
                    <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="currentColor">
                      <rect x="7" y="5" width="3.5" height="14" rx="1" />
                      <rect x="13.5" y="5" width="3.5" height="14" rx="1" />
                    </svg>
                  ) : (
                    <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M8 5.5v13a1 1 0 0 0 1.5.87l10-6.5a1 1 0 0 0 0-1.74l-10-6.5A1 1 0 0 0 8 5.5Z" />
                    </svg>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarousel(-1)}
                  disabled={!canScrollPrev}
                  aria-controls="species-results"
                  aria-label="Scroll to previous snake cards"
                  className="inline-flex size-12 items-center justify-center rounded-full border border-white/70 bg-white/55 text-forest shadow-sm backdrop-blur-md transition-colors hover:bg-white/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-auth-canvas disabled:bg-white/25 disabled:text-muted disabled:opacity-70"
                >
                  <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m15 18-6-6 6-6" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarousel(1)}
                  disabled={!canScrollNext}
                  aria-controls="species-results"
                  aria-label="Scroll to next snake cards"
                  className="inline-flex size-12 items-center justify-center rounded-full border border-white/70 bg-white/55 text-forest shadow-sm backdrop-blur-md transition-colors hover:bg-white/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-auth-canvas disabled:bg-white/25 disabled:text-muted disabled:opacity-70"
                >
                  <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m9 6 6 6-6 6" />
                  </svg>
                </button>
              </div>
            </div>

            <div
              ref={stageRef}
              className="relative"
              onMouseEnter={() => setInteracting(true)}
              onMouseLeave={() => setInteracting(false)}
              onFocus={() => setInteracting(true)}
              onBlur={() => setInteracting(false)}
            >
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0">
                <div className="absolute -left-24 top-6 size-64 rounded-full bg-primary/15 blur-3xl" />
                <div className="absolute -right-16 bottom-0 size-72 rounded-full bg-lime/30 blur-3xl" />
              </div>
            <div
              id="species-results"
              ref={trackRef}
              role="region"
              tabIndex={0}
              aria-roledescription="carousel"
              aria-label="Snake field guide cards"
              className="home-carousel-track relative z-10 -mx-1 px-1"
            >
              {cards.map((snake, index) => (
                <article
                  key={snake.label}
                  data-slide
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${index + 1} of ${cards.length}: ${snake.commonName}`}
                  className="home-carousel-slide group min-w-0 will-change-transform"
                >
                  <div className="flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-white/60 bg-white/45 p-2 shadow-[0_24px_50px_-32px_rgba(16,52,45,0.55)] backdrop-blur-xl transition duration-300 ease-out group-hover:-translate-y-1 group-hover:border-white/90 group-hover:bg-white/60 group-hover:shadow-[0_28px_60px_-28px_rgba(16,52,45,0.45)]">
                    <div className="relative overflow-hidden rounded-[1.4rem]">
                      <div
                        role="img"
                        aria-label={`Illustration of ${snake.commonName}; not an identification reference`}
                        data-art={snake.artIndex}
                        className="home-species-art aspect-square w-full transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-forest/90 via-forest/20 to-transparent"
                      />
                      <h3 className="pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-5 text-2xl font-semibold tracking-tight text-on-forest drop-shadow-sm">
                        {snake.commonName}
                      </h3>
                    </div>
                    <div className="mt-auto flex items-center justify-end gap-3 px-3 py-3">
                      <button
                        type="button"
                        onClick={() => setActiveSnake(snake)}
                        aria-haspopup="dialog"
                        aria-label={`View details for ${snake.commonName}`}
                        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                      >
                        View detail
                        <span aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5">
                          →
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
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
      {activeSnake ? <SpeciesDetailModal snake={activeSnake} onClose={closeDetail} /> : null}
    </section>
  );
}
