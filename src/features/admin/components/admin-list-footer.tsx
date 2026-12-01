export const PAGE_SIZES = [10, 25, 50] as const;

export type AdminListFooterLabels = {
  perPage: string;
  pagination: string;
  previous: string;
  next: string;
  pageNumber: string;
};

/** Page numbers to render, with a gap marker when a range is skipped. */
export function buildPageWindow(page: number, totalPages: number): (number | 'gap')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const visible = new Set([1, totalPages, page - 1, page, page + 1]);
  const numbers = [...visible]
    .filter((value) => value >= 1 && value <= totalPages)
    .sort((a, b) => a - b);

  return numbers.flatMap((value, index) => {
    const previous = numbers[index - 1];
    return previous !== undefined && value - previous > 1 ? ['gap' as const, value] : [value];
  });
}

export function AdminListFooter({
  id,
  perPage,
  onPerPageChange,
  page,
  totalPages,
  onPageChange,
  labels,
}: {
  id: string;
  perPage: number;
  onPerPageChange: (perPage: number) => void;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  labels: AdminListFooterLabels;
}) {
  const showPagination = totalPages > 1;
  const window = buildPageWindow(page, totalPages);

  return (
    <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2">
        <label htmlFor={id} className="text-sm font-medium text-muted">
          {labels.perPage}
        </label>
        <select
          id={id}
          value={perPage}
          onChange={(event) => onPerPageChange(Number(event.target.value))}
          className="min-h-10 rounded-xl border border-border bg-surface px-3 text-sm font-medium text-foreground focus:border-primary"
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </div>

      {showPagination && (
        <nav
          aria-label={labels.pagination}
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
            className="min-h-10 rounded-xl border border-border bg-surface px-4 py-1.5 text-sm font-semibold text-foreground hover:bg-accent disabled:opacity-45"
          >
            {labels.previous}
          </button>

          {window.map((entry, index) =>
            entry === 'gap' ? (
              <span key={`gap-${index}`} aria-hidden="true" className="px-1 text-sm text-muted">
                …
              </span>
            ) : (
              <button
                key={entry}
                type="button"
                aria-current={page === entry ? 'page' : undefined}
                aria-label={labels.pageNumber.replace('{{page}}', String(entry))}
                onClick={() => onPageChange(entry)}
                className={`min-h-10 min-w-10 rounded-xl px-3 py-1.5 text-sm font-semibold transition-colors ${
                  page === entry
                    ? 'bg-forest text-on-forest'
                    : 'border border-border bg-surface text-foreground hover:bg-accent'
                }`}
              >
                {entry}
              </button>
            ),
          )}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
            className="min-h-10 rounded-xl border border-border bg-surface px-4 py-1.5 text-sm font-semibold text-foreground hover:bg-accent disabled:opacity-45"
          >
            {labels.next}
          </button>
        </nav>
      )}
    </div>
  );
}
