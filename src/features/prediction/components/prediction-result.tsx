import type { PredictedClass, PredictionResult } from '../model/prediction-types';

const CLASS_NAMES: Record<PredictedClass, string> = {
  banded_krait: 'Banded krait',
  burmese_python: 'Burmese python',
  cobra: 'Cobra',
  oriental_rat_snake: 'Oriental rat snake',
  reticulated_python: 'Reticulated python',
  russell_viper: 'Russell’s viper',
  unknown: 'Unknown',
};

function displayName(label: PredictedClass): string {
  return CLASS_NAMES[label];
}

function formatScore(score: number): string {
  return `${(score * 100).toFixed(1)}%`;
}

interface PredictionResultPanelProps {
  result: PredictionResult;
  onReset: () => void;
}

export function PredictionResultPanel({ result, onReset }: PredictionResultPanelProps) {
  const score = formatScore(result.confidence);
  const isRejected = result.status === 'rejected';
  const isUnknown = result.predictedClass === 'unknown';

  const heading = isRejected
    ? 'Unable to identify confidently'
    : isUnknown
      ? 'The model selected its unknown category'
      : `Possible match: ${displayName(result.predictedClass as PredictedClass)}`;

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
          Model result
        </p>
        <h2 id="prediction-result-title" className="mt-2 text-2xl font-semibold tracking-tight text-forest">
          {heading}
        </h2>

        {isRejected ? (
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
            The best score was below the model&rsquo;s decision threshold, so no species is shown.
            That is not a statement that the snake is safe or unrelated — never use this result to
            decide whether it is safe to approach.
          </p>
        ) : isUnknown ? (
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
            The model placed this photo outside the six categories it recognizes. It does not mean
            the snake is harmless or unidentified in nature.
          </p>
        ) : (
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
            The model chose one of its six categories. It cannot confirm an exact species, and it
            cannot tell you whether a snake is venomous in the field.
          </p>
        )}

        <dl className="mt-6 grid gap-4 border-t border-border/60 pt-5 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground">
              Model score
            </dt>
            <dd className="mt-1 tabular-nums text-muted">
              {score} <span className="text-xs">(decision threshold {formatScore(result.threshold)})</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground">
              Model
            </dt>
            <dd className="mt-1 break-all text-muted">{result.modelId}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground">
              Outcome
            </dt>
            <dd className="mt-1 text-muted">
              {isRejected ? 'Rejected as low confidence' : isUnknown ? 'Accepted as unknown' : 'Accepted'}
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
          Try another photo
        </button>
        <a
          href="/#species"
          className="inline-flex min-h-12 items-center rounded-full border border-border bg-surface px-6 text-sm font-semibold text-forest transition-colors hover:bg-accent"
        >
          Read the field guide
        </a>
      </div>

      <p className="text-xs leading-relaxed text-muted">
        A model score is not a probability of a correct identification, and it is not accuracy.
        Other photos of the same snake may produce a different answer.
      </p>
    </section>
  );
}
