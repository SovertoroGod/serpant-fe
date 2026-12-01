import { useEffect, useState } from 'react';
import { useTranslation } from '@/shared/i18n/i18n';
import {
  useAdminPreprocessingOptionsQuery,
  useAdminPreprocessingSampleQuery,
} from '../api/admin-queries';
import { AdminModelTabs } from '../components/admin-model-tabs';
import { SectionCard, formatDecimal, formatLabel } from '../components/model-metric';
import {
  AdminError,
  type PixelStats,
  type PreprocessingSample,
  type PreprocessingSelection,
} from '../model/admin-types';

const STAGE_LABEL_KEYS = {
  source: 'admin.preprocessing.stageSource',
  exif_rgb: 'admin.preprocessing.stageExif',
  resize: 'admin.preprocessing.stageResize',
  model_input: 'admin.preprocessing.stageInput',
  model_rescaling: 'admin.preprocessing.stageRescaling',
} as const;

function stageLabelKey(id: string) {
  return STAGE_LABEL_KEYS[id as keyof typeof STAGE_LABEL_KEYS] ?? 'admin.preprocessing.stageSource';
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function StatRow({ label, stats }: { label: string; stats: PixelStats }) {
  return (
    <div className="rounded-xl border border-border bg-accent/20 px-3 py-2.5 text-xs">
      <p className="font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-foreground">
        min {formatDecimal(stats.min, 3)} · max {formatDecimal(stats.max, 3)} · mean{' '}
        {formatDecimal(stats.mean, 3)} · std {formatDecimal(stats.std, 3)}
      </p>
    </div>
  );
}

function ComparisonViewer({ sample }: { sample: PreprocessingSample }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'side' | 'slider'>('side');
  const [reveal, setReveal] = useState(55);
  const original = sample.stages.find((stage) => stage.id === 'source');
  const input = sample.stages.find((stage) => stage.id === 'model_input');

  if (!original || !input) return null;

  return (
    <SectionCard
      title={t('admin.preprocessing.compareTitle')}
      description={t('admin.preprocessing.compareDescription')}
      actions={
        <div className="flex rounded-xl border border-border bg-accent/20 p-1" role="group" aria-label={t('admin.preprocessing.compareMode')}>
          {(['side', 'slider'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={mode === option}
              onClick={() => setMode(option)}
              className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors ${
                mode === option ? 'bg-forest text-on-forest' : 'text-muted hover:text-forest'
              }`}
            >
              {option === 'side'
                ? t('admin.preprocessing.modeSide')
                : t('admin.preprocessing.modeSlider')}
            </button>
          ))}
        </div>
      }
    >
      {mode === 'side' ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <figure className="rounded-2xl border border-border bg-accent/10 p-3">
            <img
              src={original.image}
              alt={t('admin.preprocessing.originalAlt')}
              className="mx-auto max-h-72 w-auto rounded-xl object-contain"
            />
            <figcaption className="mt-2 text-center text-xs text-muted">
              {t('admin.preprocessing.originalCaption', {
                width: sample.source.width,
                height: sample.source.height,
                size: formatBytes(sample.source.bytes),
              })}
            </figcaption>
          </figure>
          <figure className="rounded-2xl border border-border bg-accent/10 p-3">
            <img
              src={input.image}
              alt={t('admin.preprocessing.inputAlt')}
              className="mx-auto max-h-72 w-auto rounded-xl object-contain"
            />
            <figcaption className="mt-2 text-center text-xs text-muted">
              {t('admin.preprocessing.inputCaption', {
                width: sample.imageSize[0],
                height: sample.imageSize[1],
              })}
            </figcaption>
          </figure>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="relative select-none overflow-hidden rounded-2xl border border-border bg-accent/10">
            <img
              src={input.image}
              alt={t('admin.preprocessing.inputAlt')}
              className="block max-h-80 w-full object-contain"
            />
            <div
              className="absolute inset-0"
              style={{ clipPath: `inset(0 ${100 - reveal}% 0 0)` }}
            >
              <img
                src={original.image}
                alt={t('admin.preprocessing.originalAlt')}
                className="block h-full w-full object-contain"
              />
            </div>
            <div
              aria-hidden="true"
              className="absolute inset-y-0 w-0.5 bg-lime"
              style={{ left: `${reveal}%` }}
            />
            <span className="absolute left-3 top-3 rounded-full bg-forest/85 px-2.5 py-0.5 text-xs font-semibold text-on-forest">
              {t('admin.preprocessing.originalLabel')}
            </span>
            <span className="absolute right-3 top-3 rounded-full bg-forest/85 px-2.5 py-0.5 text-xs font-semibold text-on-forest">
              {sample.imageSize[0]} × {sample.imageSize[1]}
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={reveal}
              aria-label={t('admin.preprocessing.sliderAria')}
              onChange={(event) => setReveal(Number(event.target.value))}
              className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
            />
          </div>
          <p className="text-center text-xs text-muted">
            {t('admin.preprocessing.sliderHint')}
          </p>
        </div>
      )}
    </SectionCard>
  );
}

function StageSection({ sample }: { sample: PreprocessingSample }) {
  const { t } = useTranslation();
  const [activeId, setActiveId] = useState('resize');
  const active = sample.stages.find((stage) => stage.id === activeId) ?? sample.stages[0];
  if (!active) return null;

  return (
    <SectionCard
      title={t('admin.preprocessing.stagesTitle')}
      description={t('admin.preprocessing.stagesDescription')}
    >
      <div className="flex gap-2 overflow-x-auto pb-2">
        {sample.stages.map((stage, stageIndex) => {
          const isActive = stage.id === active.id;
          return (
            <button
              key={stage.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => setActiveId(stage.id)}
              className={`min-w-36 shrink-0 rounded-xl border p-2 text-left transition-colors ${
                isActive
                  ? 'border-primary bg-primary/10'
                  : 'border-border bg-surface hover:bg-accent/30'
              }`}
            >
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-forest text-[11px] text-on-forest">
                  {stageIndex + 1}
                </span>
                {t(stageLabelKey(stage.id))}
              </span>
              <img
                src={stage.image}
                alt=""
                className="h-16 w-full rounded-lg bg-accent/20 object-contain"
              />
            </button>
          );
        })}
      </div>

      <div className="mt-4 grid gap-4 rounded-2xl border border-border bg-accent/10 p-3 sm:grid-cols-2">
        <img
          src={active.image}
          alt={active.note}
          className="mx-auto max-h-64 w-auto rounded-xl object-contain"
        />
        <div className="space-y-2 text-sm">
          <p className="font-semibold text-forest">
            {t(stageLabelKey(active.id))}
          </p>
          <p className="text-muted">{active.note}</p>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border border-border bg-surface px-2.5 py-1">
              {active.width} × {active.height} px
            </span>
            {active.id === 'model_input' && (
              <>
                <span className="rounded-full border border-border bg-surface px-2.5 py-1">
                  {t('admin.preprocessing.rangeChip', { range: '[0, 255]' })}
                </span>
                <span className="rounded-full border border-border bg-surface px-2.5 py-1">
                  float32
                </span>
              </>
            )}
            {active.id === 'model_rescaling' && (
              <span className="rounded-full border border-border bg-surface px-2.5 py-1">
                {t('admin.preprocessing.rangeChip', { range: '[-1, 1]' })}
              </span>
            )}
          </div>
          {active.id === 'model_input' && (
            <StatRow label={t('admin.preprocessing.tensorStats')} stats={sample.pixelStats.modelInput} />
          )}
          {active.id === 'model_rescaling' && (
            <StatRow label={t('admin.preprocessing.tensorStats')} stats={sample.pixelStats.rescaled} />
          )}
        </div>
      </div>
    </SectionCard>
  );
}

function AugmentationSection({ sample }: { sample: PreprocessingSample }) {
  const { t } = useTranslation();
  const { augmentation } = sample;
  const parameters = augmentation.parameters;

  return (
    <SectionCard
      title={t('admin.preprocessing.augTitle')}
      description={t('admin.preprocessing.augDescription')}
      actions={
        <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-forest">
          {t('admin.preprocessing.augBadge')}
        </span>
      }
    >
      <div className="mb-4 flex flex-wrap gap-2 text-xs">
        {parameters.rotationRange !== null && (
          <span className="rounded-full border border-border bg-surface px-2.5 py-1">
            {t('admin.preprocessing.augRotation', { degrees: parameters.rotationRange })}
          </span>
        )}
        {parameters.widthShiftRange !== null && (
          <span className="rounded-full border border-border bg-surface px-2.5 py-1">
            {t('admin.preprocessing.augTranslation', {
              percent: Math.round(parameters.widthShiftRange * 100),
            })}
          </span>
        )}
        {parameters.horizontalFlip && (
          <span className="rounded-full border border-border bg-surface px-2.5 py-1">
            {t('admin.preprocessing.augFlip')}
          </span>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {augmentation.samples.map((variant) => (
          <figure key={variant.id} className="rounded-xl border border-border bg-accent/10 p-2">
            <img
              src={variant.image}
              alt={variant.label}
              className="mx-auto h-32 w-auto rounded-lg object-contain"
            />
            <figcaption className="mt-1 text-center text-xs text-muted">
              {variant.id === 'rotate'
                ? t('admin.preprocessing.augRotation', { degrees: parameters.rotationRange ?? 0 })
                : variant.id === 'shift'
                  ? t('admin.preprocessing.augTranslation', {
                      percent: Math.round((parameters.widthShiftRange ?? 0) * 100),
                    })
                  : t('admin.preprocessing.augFlip')}
            </figcaption>
          </figure>
        ))}
      </div>
    </SectionCard>
  );
}

function TensorSummary({ sample }: { sample: PreprocessingSample }) {
  const { t } = useTranslation();
  return (
    <SectionCard
      title={t('admin.preprocessing.tensorTitle')}
      description={t('admin.preprocessing.tensorDescription')}
    >
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          [
            t('admin.preprocessing.tensorShape'),
            `${sample.imageSize[0]} × ${sample.imageSize[1]} × 3`,
          ],
          [t('admin.preprocessing.tensorDtype'), 'float32'],
          [t('admin.preprocessing.tensorRange'), '[0, 255]'],
          [t('admin.preprocessing.tensorRescaling'), sample.rescaling],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-surface px-3 py-2.5">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
            <dd className="mt-1 font-mono text-sm text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted">{t('admin.preprocessing.tensorNote')}</p>
    </SectionCard>
  );
}

function SampleControls({
  sample,
  selection,
  splits,
  onSplitChange,
  onClassChange,
  onIndexChange,
}: {
  sample: PreprocessingSample;
  selection: PreprocessingSelection;
  splits: ReturnType<typeof useAdminPreprocessingOptionsQuery>['data'];
  onSplitChange: (split: string) => void;
  onClassChange: (className: string) => void;
  onIndexChange: (index: number) => void;
}) {
  const { t } = useTranslation();
  const availableSplits = splits?.splits ?? [];
  const currentSplit = availableSplits.find((split) => split.id === selection.split);

  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="preprocessing-split" className="mb-1.5 block text-sm font-medium">
            {t('admin.preprocessing.splitLabel')}
          </label>
          <select
            id="preprocessing-split"
            value={selection.split}
            onChange={(event) => onSplitChange(event.target.value)}
            className="min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm"
          >
            {availableSplits.map((split) => (
              <option key={split.id} value={split.id}>
                {formatLabel(split.id)} ({split.classes.reduce((sum, item) => sum + item.count, 0)})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="preprocessing-class" className="mb-1.5 block text-sm font-medium">
            {t('admin.preprocessing.classLabel')}
          </label>
          <select
            id="preprocessing-class"
            value={selection.className}
            onChange={(event) => onClassChange(event.target.value)}
            className="min-h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm"
          >
            {(currentSplit?.classes ?? []).map((option) => (
              <option key={option.name} value={option.name}>
                {formatLabel(option.name)} ({option.count})
              </option>
            ))}
          </select>
        </div>
        <div>
          <span className="mb-1.5 block text-sm font-medium">{t('admin.preprocessing.sampleLabel')}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onIndexChange(selection.index - 1)}
              disabled={selection.index <= 0}
              className="min-h-11 min-w-11 rounded-xl border border-border text-sm font-semibold disabled:opacity-40"
              aria-label={t('admin.preprocessing.previousSample')}
            >
              ‹
            </button>
            <span className="min-w-20 text-center text-sm tabular-nums">
              {selection.index + 1} / {sample.availableCount}
            </span>
            <button
              type="button"
              onClick={() => onIndexChange(selection.index + 1)}
              disabled={selection.index >= sample.availableCount - 1}
              className="min-h-11 min-w-11 rounded-xl border border-border text-sm font-semibold disabled:opacity-40"
              aria-label={t('admin.preprocessing.nextSample')}
            >
              ›
            </button>
            <button
              type="button"
              onClick={() => onIndexChange(Math.floor(Math.random() * sample.availableCount))}
              className="min-h-11 rounded-xl border border-border px-3 text-xs font-semibold hover:bg-accent/40"
            >
              {t('admin.preprocessing.randomSample')}
            </button>
          </div>
        </div>
      </div>
      <p className="mt-3 truncate text-xs text-muted" title={sample.fileName}>
        {sample.datasetLabel}/{sample.split}/{sample.className}/{sample.fileName} ·{' '}
        {formatBytes(sample.source.bytes)} · {sample.source.format ?? '—'} ·{' '}
        {t('admin.preprocessing.exifValue', { orientation: sample.source.exifOrientation })}
        {sample.source.exifTransposed ? ` · ${t('admin.preprocessing.exifApplied')}` : ''}
      </p>
      <p aria-live="polite" className="sr-only">
        {t('admin.preprocessing.liveRegion', {
          className: formatLabel(sample.className),
          index: selection.index + 1,
          total: sample.availableCount,
        })}
      </p>
    </div>
  );
}

export function AdminModelPreprocessingPage() {
  const { t } = useTranslation();
  const options = useAdminPreprocessingOptionsQuery();
  const [split, setSplit] = useState<string | null>(null);
  const [className, setClassName] = useState<string | null>(null);
  const [index, setIndex] = useState(0);

  const splits = options.data?.splits ?? [];

  useEffect(() => {
    if (!splits.length) return;
    const current = splits.find((entry) => entry.id === split);
    if (current && current.classes.some((entry) => entry.name === className)) return;
    const preferred = splits.find((entry) => entry.id === 'valid') ?? splits[0];
    const firstClass = preferred.classes[0];
    if (!firstClass) return;
    setSplit(preferred.id);
    setClassName(firstClass.name);
    setIndex(0);
  }, [splits, split, className]);

  const selection: PreprocessingSelection | null =
    split && className ? { split, className, index } : null;
  const sample = useAdminPreprocessingSampleQuery(selection);

  function handleSplitChange(nextSplit: string) {
    const target = splits.find((entry) => entry.id === nextSplit);
    const firstClass = target?.classes[0];
    setSplit(nextSplit);
    if (firstClass) setClassName(firstClass.name);
    setIndex(0);
  }

  function handleClassChange(nextClass: string) {
    setClassName(nextClass);
    setIndex(0);
  }

  function handleIndexChange(nextIndex: number) {
    const count = sample.data?.availableCount ?? 0;
    if (!count) return;
    setIndex(((nextIndex % count) + count) % count);
  }

  const datasetUnavailable =
    (options.error instanceof AdminError && options.error.code === 'dataset_unavailable') ||
    (sample.error instanceof AdminError && sample.error.code === 'dataset_unavailable');

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">
            {t('admin.preprocessing.kicker')}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-forest sm:text-3xl">
            {t('admin.preprocessing.title')}
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-muted">
            {t('admin.preprocessing.description')}
          </p>
        </div>
        <AdminModelTabs />
      </header>

      {(options.isPending || (selection && sample.isPending)) && (
        <p role="status" className="text-sm text-muted">
          {t('admin.preprocessing.loading')}
        </p>
      )}

      {options.isError && (
        <div role="alert" className="rounded-2xl border border-danger/30 bg-danger/5 p-4">
          <p className="text-sm font-semibold text-danger">
            {datasetUnavailable
              ? t('admin.preprocessing.unavailableTitle')
              : t('admin.preprocessing.loadError')}
          </p>
          <p className="mt-1 text-sm text-muted">
            {datasetUnavailable
              ? t('admin.preprocessing.unavailableDescription')
              : options.error instanceof Error
                ? options.error.message
                : t('admin.model.pleaseTryAgain')}
          </p>
          {!datasetUnavailable && (
            <button
              type="button"
              onClick={() => void options.refetch()}
              className="mt-3 min-h-11 rounded-xl border border-danger/40 bg-surface px-4 text-sm font-semibold text-danger hover:bg-danger/10"
            >
              {t('admin.model.tryAgain')}
            </button>
          )}
        </div>
      )}

      {options.data && !options.data.datasetAvailable && (
        <div className="rounded-2xl border border-border bg-surface p-5">
          <p className="text-sm font-semibold text-forest">
            {t('admin.preprocessing.unavailableTitle')}
          </p>
          <p className="mt-1 text-sm text-muted">
            {t('admin.preprocessing.unavailableDescription')}
          </p>
        </div>
      )}

      {options.data?.datasetAvailable && sample.isError && (
        <div role="alert" className="rounded-2xl border border-danger/30 bg-danger/5 p-4">
          <p className="text-sm font-semibold text-danger">
            {t('admin.preprocessing.sampleError')}
          </p>
          <p className="mt-1 text-sm text-muted">
            {sample.error instanceof Error
              ? sample.error.message
              : t('admin.model.pleaseTryAgain')}
          </p>
          <button
            type="button"
            onClick={() => void sample.refetch()}
            className="mt-3 min-h-11 rounded-xl border border-danger/40 bg-surface px-4 text-sm font-semibold text-danger hover:bg-danger/10"
          >
            {t('admin.model.tryAgain')}
          </button>
        </div>
      )}

      {options.data?.datasetAvailable && sample.data && selection && (
        <>
          <SampleControls
            sample={sample.data}
            selection={selection}
            splits={options.data}
            onSplitChange={handleSplitChange}
            onClassChange={handleClassChange}
            onIndexChange={handleIndexChange}
          />
          <ComparisonViewer sample={sample.data} />
          <StageSection sample={sample.data} />
          <TensorSummary sample={sample.data} />
          <AugmentationSection sample={sample.data} />
        </>
      )}
    </div>
  );
}
