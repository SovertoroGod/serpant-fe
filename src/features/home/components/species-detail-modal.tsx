import { useEffect, useRef } from 'react';
import { useTranslation } from '@/shared/i18n/i18n';
import type { PublicSpeciesCard } from '../api/species-api';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface SpeciesDetailModalProps {
  snake: PublicSpeciesCard;
  onClose: () => void;
}

export function SpeciesDetailModal({ snake, onClose }: SpeciesDetailModalProps) {
  const { t } = useTranslation();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const bodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = bodyOverflow;
      previouslyFocused?.focus();
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-forest/55 backdrop-blur-sm sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="species-detail-title"
        aria-describedby="species-detail-disclaimer"
        className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-[1.75rem] border border-border bg-surface shadow-2xl sm:max-h-[90vh] sm:rounded-[1.75rem]"
      >
        <div className="relative shrink-0">
          <div
            role="img"
            aria-label={t('species.artAlt', { name: snake.commonName })}
            data-art={snake.artIndex}
            className="home-species-art aspect-square w-full"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-forest/90 via-forest/15 to-transparent"
          />
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={t('species.detailClose')}
            className="absolute right-4 top-4 inline-flex size-11 items-center justify-center rounded-full bg-surface/90 text-forest shadow-md transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <svg
              aria-hidden="true"
              className="size-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
          <div className="absolute inset-x-0 bottom-0 px-6 pb-5">
            <p className="text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-lime">
              {t('species.detailGuide')}
            </p>
            <h2
              id="species-detail-title"
              className="mt-1 text-3xl font-semibold tracking-tight text-on-forest"
            >
              {snake.commonName}
            </h2>
            <p className="text-sm italic text-on-forest/80">{snake.scientificName}</p>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-6 sm:p-7">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                snake.venomous ? 'bg-danger/10 text-danger' : 'bg-primary/10 text-primary'
              }`}
            >
              {snake.venomous ? t('species.filterVenomous') : t('species.filterNonVenomous')}
            </span>
            <span className="text-xs text-muted">{t('species.detailLabel', { label: snake.label })}</span>
          </div>

          <p className="whitespace-pre-line text-sm leading-relaxed text-muted">
            {snake.description}
          </p>

          <dl className="space-y-4 border-t border-border/70 pt-5 text-sm leading-relaxed">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground">
                {t('species.habitat')}
              </dt>
              <dd className="mt-1.5 whitespace-pre-line text-muted">{snake.habitat}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground">
                {t('species.coexistence')}
              </dt>
              <dd className="mt-1.5 whitespace-pre-line text-muted">{snake.coexistence}</dd>
            </div>
          </dl>

          {snake.caveat ? (
            <p className="rounded-xl bg-accent/70 px-4 py-3 text-xs leading-relaxed text-foreground">
              {snake.caveat}
            </p>
          ) : null}

          <p id="species-detail-disclaimer" className="text-xs leading-relaxed text-muted">
            {t('species.detailDisclaimer')}
          </p>
        </div>
      </div>
    </div>
  );
}
