import { useTranslation } from '@/shared/i18n/i18n';
import { predictionClassLabel } from '../model/prediction-labels';
import type { PredictedClass, PredictionResult } from '../model/prediction-types';

function formatScore(score: number): string {
  return `${(score * 100).toFixed(1)}%`;
}

interface PredictionResultPanelProps {
  result: PredictionResult;
  onReset: () => void;
}

export function PredictionResultPanel({ result, onReset }: PredictionResultPanelProps) {
  const { t, language } = useTranslation();
  const score = formatScore(result.confidence);
  const isRejected = result.status === 'rejected';
  const isUnknown = result.predictedClass === 'unknown';

  const heading = isRejected
    ? t('result.rejectedHeading')
    : isUnknown
      ? t('result.unknownHeading')
      : t('result.matchHeading', {
          name: predictionClassLabel(result.predictedClass as PredictedClass, language),
        });

  const tone = isRejected
    ? 'border-warning-ink/30 bg-warning-surface'
    : isUnknown
      ? 'border-border bg-accent/50'
      : 'border-primary/30 bg-primary/5';

  return (
    <section
      aria-labelledby="prediction-result-title"
      className="space-y-5"
      data-status={result.status}
    >
      <div className={`rounded-3xl border p-6 sm:p-8 ${tone}`}>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">
          {t('result.modelResult')}
        </p>
        <h2 id="prediction-result-title" className="mt-2 text-2xl font-semibold tracking-tight text-forest">
          {heading}
        </h2>

        {isRejected ? (
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
            {t('result.rejectedText')}
          </p>
        ) : isUnknown ? (
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
            {t('result.unknownText')}
          </p>
        ) : (
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
            {t('result.acceptedText')}
          </p>
        )}

        <dl className="mt-6 grid gap-4 border-t border-border/60 pt-5 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground">
              {t('result.modelScore')}
            </dt>
            <dd className="mt-1 tabular-nums text-muted">
              {score} <span className="text-xs">{t('result.threshold', { score: formatScore(result.threshold) })}</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground">
              {t('result.model')}
            </dt>
            <dd className="mt-1 break-all text-muted">{result.modelId}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground">
              {t('result.outcome')}
            </dt>
            <dd className="mt-1 text-muted">
              {isRejected ? t('result.outcomeRejected') : isUnknown ? t('result.outcomeUnknown') : t('result.outcomeAccepted')}
            </dd>
          </div>
        </dl>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex min-h-12 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
        >
          {t('result.tryAnother')}
        </button>
        <a
          href="/#species"
          className="inline-flex min-h-12 items-center rounded-full border border-border bg-surface px-6 text-sm font-semibold text-forest transition-colors hover:bg-accent"
        >
          {t('result.readGuide')}
        </a>
      </div>

      <p className="text-xs leading-relaxed text-muted">
        {t('result.note')}
      </p>
    </section>
  );
}
