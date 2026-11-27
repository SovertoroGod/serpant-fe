import { Link } from '@tanstack/react-router';
import { useRef, useState } from 'react';
import { SPECIES_META_BY_LABEL } from '@/features/home/data/species';
import { useTranslation, type Language } from '@/shared/i18n/i18n';
import { useAdminSpeciesCardsQuery } from '../api/admin-queries';
import type { SpeciesListViewMode, VenomFilter } from '../model/admin-types';

const PAGE_SIZES = [3, 6] as const;

function formatLabelTitle(label: string): string {
  return label
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatUpdatedAt(timestamp: number | null, language: Language, notSavedLabel: string): string {
  if (timestamp === null) return notSavedLabel;
  return new Date(timestamp * 1000).toLocaleString(language === 'my' ? 'my-MM' : undefined);
}

export function AdminSnakesPage() {
  const { t, language } = useTranslation();
  const [search, setSearch] = useState('');
  const [venomFilter, setVenomFilter] = useState<VenomFilter>('all');
  const [viewMode, setViewMode] = useState<SpeciesListViewMode>('card');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<number>(6);
  const searchRef = useRef<HTMLInputElement>(null);

  const venomFilters: { value: VenomFilter; label: string }[] = [
    { value: 'all', label: t('species.filterAll') },
    { value: 'venomous', label: t('species.filterVenomous') },
    { value: 'non-venomous', label: t('species.filterNonVenomous') },
  ];

  const cardsQuery = useAdminSpeciesCardsQuery({
    q: search,
    venomous: venomFilter,
    page,
    perPage,
  });

  const data = cardsQuery.data;
  const slots = data?.cards ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? 0;
  const startItem = total === 0 ? 0 : (page - 1) * perPage + 1;
  const endItem = total === 0 ? 0 : Math.min(page * perPage, total);

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  function handleVenomChange(next: VenomFilter) {
    setVenomFilter(next);
    setPage(1);
  }

  function handlePerPageChange(next: number) {
    setPerPage(next);
    setPage(1);
  }

  function resetFilters() {
    setSearch('');
    setVenomFilter('all');
    setPage(1);
    searchRef.current?.focus();
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            {t('admin.snakes.kicker')}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-forest">
            {t('admin.snakes.title')}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            {t('admin.snakes.description')}
          </p>
        </div>

        <div
          role="group"
          aria-label={t('admin.snakes.layout')}
          className="inline-flex shrink-0 rounded-xl border border-border bg-surface p-1"
        >
          <button
            type="button"
            aria-pressed={viewMode === 'card'}
            onClick={() => setViewMode('card')}
            className={`min-h-10 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${
              viewMode === 'card'
                ? 'bg-forest text-on-forest'
                : 'text-foreground hover:bg-accent'
            }`}
          >
            {t('admin.snakes.cardView')}
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'table'}
            onClick={() => setViewMode('table')}
            className={`min-h-10 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${
              viewMode === 'table'
                ? 'bg-forest text-on-forest'
                : 'text-foreground hover:bg-accent'
            }`}
          >
            {t('admin.snakes.tableView')}
          </button>
        </div>
      </header>

      <section
        aria-label={t('admin.snakes.filterAria')}
        className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4 sm:p-5 lg:flex-row lg:items-end lg:justify-between"
      >
        <div className="w-full lg:max-w-xs">
          <label htmlFor="admin-species-search" className="mb-1.5 block text-sm font-medium text-foreground">
            {t('admin.snakes.searchLabel')}
          </label>
          <input
            ref={searchRef}
            id="admin-species-search"
            type="text"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder={t('admin.snakes.searchPlaceholder')}
            className="min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted focus:border-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label={t('species.filterAria')} className="flex flex-wrap gap-2">
            {venomFilters.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={venomFilter === option.value}
                onClick={() => handleVenomChange(option.value)}
                className={`min-h-11 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                  venomFilter === option.value
                    ? 'border-forest bg-forest text-on-forest'
                    : 'border-border bg-surface text-foreground hover:border-primary hover:bg-accent'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="admin-per-page" className="text-sm font-medium text-muted">
              {t('admin.snakes.perPage')}
            </label>
            <select
              id="admin-per-page"
              value={perPage}
              onChange={(e) => handlePerPageChange(Number(e.target.value))}
              className="min-h-11 rounded-xl border border-border bg-surface px-3 text-sm font-medium text-foreground focus:border-primary"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {cardsQuery.isPending ? (
        <div role="status" className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <p className="sr-only">{t('admin.snakes.loading')}</p>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} aria-hidden="true" className="h-44 animate-pulse rounded-2xl border border-border bg-surface p-6" />
          ))}
        </div>
      ) : cardsQuery.isError ? (
        <div role="alert" className="rounded-2xl border border-danger/30 bg-surface p-8 text-center">
          <h2 className="text-lg font-semibold text-forest">{t('admin.snakes.loadErrorTitle')}</h2>
          <p className="mt-2 text-sm text-muted">
            {cardsQuery.error instanceof Error ? cardsQuery.error.message : t('admin.editor.pleaseTryAgain')}
          </p>
          <button
            type="button"
            onClick={() => void cardsQuery.refetch()}
            className="mt-5 min-h-11 rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-primary hover:bg-accent"
          >
            {t('admin.snakes.tryAgain')}
          </button>
        </div>
      ) : slots.length === 0 ? (
        <div className="rounded-2xl border border-border bg-surface px-6 py-12 text-center">
          <h2 className="text-xl font-semibold text-forest">{t('admin.snakes.emptyTitle')}</h2>
          <p className="mt-2 text-sm text-muted">
            {t('admin.snakes.emptyText')}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 min-h-11 rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-primary hover:bg-accent"
          >
            {t('species.resetFilters')}
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
            <p role="status" aria-live="polite">
              {t('admin.snakes.showing', { from: startItem, to: endItem, total })}
            </p>
            {cardsQuery.isFetching && <span className="text-xs">{t('admin.snakes.updating')}</span>}
          </div>

          {viewMode === 'card' ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {slots.map((slot) => {
                const meta = SPECIES_META_BY_LABEL[slot.label];
                const isConfigured = slot.content !== null;
                return (
                  <article
                    key={slot.label}
                    className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-6"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold tabular-nums tracking-widest text-muted">
                          {t('admin.snakes.slot', { number: String(slot.artIndex + 1).padStart(2, '0'), label: slot.label })}
                        </span>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              slot.venomous ? 'bg-danger/10 text-danger' : 'bg-primary/10 text-primary'
                            }`}
                          >
                            {slot.venomous ? t('species.filterVenomous') : t('species.filterNonVenomous')}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              isConfigured
                                ? 'bg-accent text-forest'
                                : 'border border-danger/40 bg-danger/5 text-danger'
                            }`}
                          >
                            {isConfigured ? t('admin.snakes.configured') : t('admin.snakes.missingContent')}
                          </span>
                        </div>
                      </div>

                      <h2 className="mt-4 text-xl font-semibold text-forest">
                        {slot.content ? slot.content.commonName : formatLabelTitle(slot.label)}
                      </h2>
                      <p className="mt-1 text-sm italic text-muted">
                        {slot.content ? slot.content.scientificName : t('admin.snakes.noContent')}
                      </p>
                      {meta.caveat && (
                        <p className="mt-3 rounded-lg bg-accent/60 px-3 py-2 text-xs text-foreground">
                          {meta.caveat}
                        </p>
                      )}
                    </div>

                    <div className="mt-6 flex items-center justify-between gap-4 border-t border-border/60 pt-4">
                      <span className="text-xs text-muted">
                        {t('admin.snakes.updated', { date: formatUpdatedAt(slot.updatedAt, language, t('admin.snakes.notSavedYet')) })}
                      </span>
                      <Link
                        to="/admin/snakes/$label"
                        params={{ label: slot.label }}
                        className="inline-flex min-h-10 items-center rounded-xl bg-forest px-4 py-2 text-sm font-semibold text-on-forest hover:opacity-95"
                      >
                        {isConfigured ? t('admin.snakes.editCard') : t('admin.snakes.addContent')}
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-auth-canvas/60 text-xs font-semibold uppercase tracking-wider text-muted">
                    <th className="px-4 py-3.5">{t('admin.snakes.tableSlot')}</th>
                    <th className="px-4 py-3.5">{t('admin.snakes.tableCommon')}</th>
                    <th className="px-4 py-3.5">{t('admin.snakes.tableScientific')}</th>
                    <th className="px-4 py-3.5">{t('admin.snakes.tableVenom')}</th>
                    <th className="px-4 py-3.5">{t('admin.snakes.tableStatus')}</th>
                    <th className="px-4 py-3.5">{t('admin.snakes.tableUpdated')}</th>
                    <th className="px-4 py-3.5 text-right">{t('admin.snakes.tableAction')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {slots.map((slot) => {
                    const isConfigured = slot.content !== null;
                    return (
                      <tr key={slot.label} className="hover:bg-auth-canvas/40">
                        <td className="px-4 py-3.5 font-mono text-xs text-muted">
                          {t('admin.snakes.slot', { number: String(slot.artIndex + 1).padStart(2, '0'), label: slot.label })}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-forest">
                          {slot.content ? slot.content.commonName : formatLabelTitle(slot.label)}
                        </td>
                        <td className="px-4 py-3.5 italic text-muted">
                          {slot.content ? slot.content.scientificName : '—'}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              slot.venomous ? 'bg-danger/10 text-danger' : 'bg-primary/10 text-primary'
                            }`}
                          >
                            {slot.venomous ? t('species.filterVenomous') : t('species.filterNonVenomous')}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              isConfigured
                                ? 'bg-accent text-forest'
                                : 'border border-danger/40 bg-danger/5 text-danger'
                            }`}
                          >
                            {isConfigured ? t('admin.snakes.configured') : t('admin.snakes.missing')}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-muted">
                          {formatUpdatedAt(slot.updatedAt, language, t('admin.snakes.notSavedYet'))}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <Link
                            to="/admin/snakes/$label"
                            params={{ label: slot.label }}
                            className="inline-flex min-h-9 items-center rounded-lg bg-forest px-3 py-1.5 text-xs font-semibold text-on-forest hover:opacity-95"
                          >
                            {isConfigured ? t('admin.snakes.edit') : t('admin.snakes.add')}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <nav
              aria-label={t('admin.snakes.pagination')}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3"
            >
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-10 rounded-xl border border-border bg-surface px-4 py-1.5 text-sm font-semibold text-foreground hover:bg-accent disabled:opacity-45"
              >
                {t('admin.snakes.previous')}
              </button>
              <div className="flex flex-wrap items-center gap-1.5">
                {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
                  <button
                    key={pageNumber}
                    type="button"
                    aria-current={page === pageNumber ? 'page' : undefined}
                    onClick={() => setPage(pageNumber)}
                    className={`min-h-10 min-w-10 rounded-xl px-3 py-1.5 text-sm font-semibold transition-colors ${
                      page === pageNumber
                        ? 'bg-forest text-on-forest'
                        : 'border border-border bg-surface text-foreground hover:bg-accent'
                    }`}
                  >
                    {pageNumber}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-10 rounded-xl border border-border bg-surface px-4 py-1.5 text-sm font-semibold text-foreground hover:bg-accent disabled:opacity-45"
              >
                {t('admin.snakes.next')}
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
