import { Link } from '@tanstack/react-router';
import { SPECIES_META_BY_LABEL } from '@/features/home/data/species';
import { useAdminSpeciesCardsQuery } from '../api/admin-queries';

function formatLabelTitle(label: string): string {
  return label
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatUpdatedAt(timestamp: number | null): string {
  if (timestamp === null) return 'Not yet saved';
  return new Date(timestamp * 1000).toLocaleString();
}

export function AdminSnakesPage() {
  const cardsQuery = useAdminSpeciesCardsQuery();

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Content management
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-forest">
            Six species guide cards
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Manage the six canonical snake cards shown on the public homepage. Classifier labels,
            display order, venom status, and illustrations are fixed.
          </p>
        </div>
      </header>

      {cardsQuery.isPending ? (
        <div role="status" className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <p className="sr-only">Loading species card slots…</p>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} aria-hidden="true" className="h-44 animate-pulse rounded-2xl border border-border bg-surface p-6" />
          ))}
        </div>
      ) : cardsQuery.isError ? (
        <div role="alert" className="rounded-2xl border border-danger/30 bg-surface p-8 text-center">
          <h2 className="text-lg font-semibold text-forest">Unable to load species card slots</h2>
          <p className="mt-2 text-sm text-muted">
            {cardsQuery.error instanceof Error ? cardsQuery.error.message : 'Please try again.'}
          </p>
          <button
            type="button"
            onClick={() => void cardsQuery.refetch()}
            className="mt-5 min-h-11 rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-primary hover:bg-accent"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {cardsQuery.data.map((slot) => {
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
                      SLOT {String(slot.artIndex + 1).padStart(2, '0')} · {slot.label}
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          slot.venomous ? 'bg-danger/10 text-danger' : 'bg-primary/10 text-primary'
                        }`}
                      >
                        {slot.venomous ? 'Venomous' : 'Non-venomous'}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          isConfigured
                            ? 'bg-accent text-forest'
                            : 'border border-danger/40 bg-danger/5 text-danger'
                        }`}
                      >
                        {isConfigured ? 'Configured' : 'Missing content'}
                      </span>
                    </div>
                  </div>

                  <h2 className="mt-4 text-xl font-semibold text-forest">
                    {slot.content ? slot.content.commonName : formatLabelTitle(slot.label)}
                  </h2>
                  <p className="mt-1 text-sm italic text-muted">
                    {slot.content ? slot.content.scientificName : 'No content saved for this slot yet.'}
                  </p>
                  {meta.caveat && (
                    <p className="mt-3 rounded-lg bg-accent/60 px-3 py-2 text-xs text-foreground">
                      {meta.caveat}
                    </p>
                  )}
                </div>

                <div className="mt-6 flex items-center justify-between gap-4 border-t border-border/60 pt-4">
                  <span className="text-xs text-muted">
                    Updated: {formatUpdatedAt(slot.updatedAt)}
                  </span>
                  <Link
                    to="/admin/snakes/$label"
                    params={{ label: slot.label }}
                    className="inline-flex min-h-10 items-center rounded-xl bg-forest px-4 py-2 text-sm font-semibold text-on-forest hover:opacity-95"
                  >
                    {isConfigured ? 'Edit card' : 'Add content'}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
