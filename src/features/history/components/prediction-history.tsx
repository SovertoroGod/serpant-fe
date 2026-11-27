import { useEffect, useState } from 'react';
import { predictionClassLabel } from '@/features/prediction/model/prediction-labels';
import { useTranslation, type Language } from '@/shared/i18n/i18n';
import { fetchPredictionImage } from '../api/history-client';
import { usePredictionHistory } from '../api/history-queries';
import type { PredictionHistoryItem } from '../model/history-types';

function formatDate(unixSeconds: number, language: Language): string {
  return new Date(unixSeconds * 1000).toLocaleString(language === 'my' ? 'my-MM' : undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function formatScore(score: number): string {
  return `${(score * 100).toFixed(1)}%`;
}

/**
 * Loads the stored photo as a blob. The bearer token is sent in a header so it
 * never appears in an image URL, and the object URL is revoked on cleanup.
 */
function HistoryThumbnail({ item, label }: { item: PredictionHistoryItem; label: string }) {
  const { t } = useTranslation();
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | null = null;
    setSrc(null);
    setFailed(false);

    fetchPredictionImage(item.id, controller.signal)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [item.id]);

  if (failed) {
    return (
      <div className="flex size-20 shrink-0 items-center justify-center rounded-xl border border-border bg-accent/40 text-xs text-muted">
        {t('history.noImage')}
      </div>
    );
  }
  if (!src) {
    return (
      <div
        aria-hidden="true"
        className="size-20 shrink-0 animate-pulse rounded-xl border border-border bg-accent/40"
      />
    );
  }
  return (
    <img
      src={src}
      alt={t('history.thumbnailAlt', { outcome: label })}
      className="size-20 shrink-0 rounded-xl border border-border object-cover"
    />
  );
}

export function PredictionHistory() {
  const { t, language } = useTranslation();
  const history = usePredictionHistory();

  function outcomeLabel(item: PredictionHistoryItem): string {
    if (item.status === 'rejected') return t('history.notConfident');
    return predictionClassLabel(item.predictedClass ?? 'unknown', language);
  }

  return (
    <section
      aria-labelledby="prediction-history-heading"
      className="space-y-4 rounded-2xl border border-border bg-surface p-6 sm:p-8"
    >
      <div className="space-y-1">
        <h2 id="prediction-history-heading" className="text-xl font-semibold">
          {t('history.title')}
        </h2>
        <p className="text-sm text-muted">
          {t('history.description')}
        </p>
      </div>

      {history.isPending ? (
        <p role="status" className="text-sm text-muted">
          {t('history.loading')}
        </p>
      ) : history.isError ? (
        <div role="alert" className="space-y-3 text-sm text-danger">
          <p>{t('history.loadError')}</p>
          <button
            type="button"
            onClick={() => void history.refetch()}
            className="inline-flex min-h-11 items-center rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-forest transition-colors hover:bg-accent"
          >
            {t('history.tryAgain')}
          </button>
        </div>
      ) : history.data.length === 0 ? (
        <p className="text-sm text-muted">
          {t('history.empty')}
        </p>
      ) : (
        <ul className="space-y-4">
          {history.data.map((item) => {
            const label = outcomeLabel(item);
            return (
              <li
                key={item.id}
                className="flex gap-4 border-t border-border/70 pt-4 first:border-0 first:pt-0"
              >
                <HistoryThumbnail item={item} label={label} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-forest">{label}</p>
                  <p className="mt-1 text-xs text-muted">
                    {t('history.meta', { date: formatDate(item.createdAt, language), score: formatScore(item.confidence) })}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {item.status === 'rejected'
                      ? t('history.rejectedNote')
                      : item.predictedClass === 'unknown'
                        ? t('history.unknownNote')
                        : t('history.acceptedNote')}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
