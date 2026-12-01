import { Link } from '@tanstack/react-router';
import { useTranslation } from '@/shared/i18n/i18n';
import { useAdminModelInsightsQuery } from '../api/admin-queries';
import { AdminModelTabs } from '../components/admin-model-tabs';
import {
  Fact,
  MetricTile,
  SectionCard,
  formatDecimal,
  formatLabel,
  formatPercent,
} from '../components/model-metric';
import type { ModelInsights } from '../model/admin-types';

function KpiStrip({ insights }: { insights: ModelInsights }) {
  const { t } = useTranslation();
  const evaluation = insights.evaluation;
  if (!evaluation) return null;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <MetricTile
        label={t('admin.evaluation.accuracy')}
        value={formatPercent(evaluation.accuracy)}
        hint={t('admin.evaluation.beforeRejection')}
      />
      <MetricTile
        label={t('admin.evaluation.macroF1')}
        value={formatDecimal(evaluation.macroF1, 3)}
      />
      <MetricTile
        label={t('admin.evaluation.coverage')}
        value={formatPercent(evaluation.coverage)}
        hint={t('admin.evaluation.acceptedCount', {
          accepted: evaluation.accepted,
          samples: evaluation.samples,
        })}
      />
      <MetricTile
        label={t('admin.evaluation.acceptedAccuracy')}
        value={formatPercent(evaluation.acceptedAccuracy)}
      />
      <MetricTile
        label={t('admin.model.thresholdValue')}
        value={formatPercent(insights.threshold.value)}
        hint={t('admin.model.thresholdDescription')}
      />
    </div>
  );
}

function PipelineOverview() {
  const { t } = useTranslation();
  const stages = [
    { key: 'source', label: 'admin.preprocessing.stageSource', detail: 'JPEG / PNG' },
    { key: 'exif', label: 'admin.preprocessing.stageExif', detail: 'EXIF → RGB' },
    { key: 'resize', label: 'admin.preprocessing.stageResize', detail: '224 × 224 bilinear' },
    { key: 'input', label: 'admin.preprocessing.stageInput', detail: 'float32 [0, 255]' },
    { key: 'rescale', label: 'admin.preprocessing.stageRescaling', detail: 'x / 127.5 - 1' },
  ] as const;

  return (
    <SectionCard
      title={t('admin.model.pipelineTitle')}
      description={t('admin.model.pipelineDescription')}
      actions={
        <Link
          to="/admin/model/preprocessing"
          className="min-h-11 content-center text-sm font-semibold text-primary underline-offset-2 hover:underline"
        >
          {t('admin.model.pipelineCta')}
        </Link>
      }
    >
      <ol className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {stages.map((stage, index) => (
          <li
            key={stage.key}
            className="rounded-xl border border-border bg-accent/15 px-3 py-2.5"
          >
            <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-forest text-[11px] text-on-forest">
                {index + 1}
              </span>
              {t(stage.label)}
            </p>
            <p className="mt-1 font-mono text-xs text-foreground">{stage.detail}</p>
          </li>
        ))}
      </ol>
    </SectionCard>
  );
}

function QualityFlags({ insights }: { insights: ModelInsights }) {
  const { t } = useTranslation();
  const flagged = insights.classes.filter(
    (item) => (item.recall !== null && item.recall < 0.8) || item.rejected > 0,
  );

  return (
    <SectionCard
      title={t('admin.model.qualityTitle')}
      description={t('admin.model.qualityDescription')}
      actions={
        <Link
          to="/admin/model/evaluation"
          className="min-h-11 content-center text-sm font-semibold text-primary underline-offset-2 hover:underline"
        >
          {t('admin.evaluation.nav')}
        </Link>
      }
    >
      {flagged.length === 0 ? (
        <p className="text-sm text-muted">{t('admin.model.qualityEmpty')}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {flagged.map((item) => (
            <li
              key={item.name}
              className="rounded-xl border border-border bg-accent/20 px-3 py-2 text-sm"
            >
              <span className="font-medium text-foreground">{formatLabel(item.name)}</span>
              {item.recall !== null && item.recall < 0.8 && (
                <span className="ml-2 text-xs text-danger">
                  {t('admin.model.qualityRecall', { value: formatPercent(item.recall) })}
                </span>
              )}
              {item.rejected > 0 && (
                <span className="ml-2 text-xs text-muted">
                  {t('admin.model.qualityRejected', { count: item.rejected })}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

function BundleSection({ insights }: { insights: ModelInsights }) {
  const { t } = useTranslation();
  const { bundle } = insights;
  const reloadParity = bundle.reloadParity;

  return (
    <SectionCard title={t('admin.model.bundleTitle')} description={t('admin.model.bundleDescription')}>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Fact label={t('admin.model.runId')} value={bundle.runId} />
        <Fact label={t('admin.model.architecture')} value={bundle.model ?? '—'} />
        <Fact
          label={t('admin.model.createdAt')}
          value={bundle.createdAt ? new Date(bundle.createdAt).toLocaleString() : '—'}
        />
        <Fact label={t('admin.model.seed')} value={bundle.seed ?? '—'} />
        <Fact label={t('admin.model.bestStage')} value={bundle.bestStage ?? '—'} />
        <Fact
          label={t('admin.model.bestLoss')}
          value={formatDecimal(bundle.bestValidationLoss, 4)}
        />
        <Fact label={t('admin.model.initialWeights')} value={bundle.initialWeights ?? '—'} />
        <Fact label={t('admin.model.selectionSplit')} value={bundle.selectionSplit ?? '—'} />
        <Fact
          label={t('admin.model.dataReviewed')}
          value={bundle.dataReviewed === null ? '—' : bundle.dataReviewed ? t('admin.model.yes') : t('admin.model.no')}
        />
        <Fact
          label={t('admin.model.reloadParity')}
          value={
            reloadParity
              ? t('admin.model.reloadParityValue', {
                  samples: reloadParity.samples,
                  error: formatDecimal(reloadParity.maxAbsoluteError, 6),
                })
              : '—'
          }
        />
        <Fact
          label={t('admin.model.sha256')}
          value={
            <span className="font-mono text-xs" title={bundle.modelSha256 ?? undefined}>
              {bundle.modelSha256 ? `${bundle.modelSha256.slice(0, 16)}…` : '—'}
            </span>
          }
        />
        <Fact label={t('admin.model.platform')} value={bundle.platform ?? '—'} />
      </dl>
    </SectionCard>
  );
}

function InputContractSection({ insights }: { insights: ModelInsights }) {
  const { t } = useTranslation();
  const { preprocessing } = insights;

  return (
    <SectionCard title={t('admin.model.inputTitle')} description={t('admin.model.inputDescription')}>
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Fact
          label={t('admin.model.imageSize')}
          value={preprocessing.imageSize ? `${preprocessing.imageSize[0]} × ${preprocessing.imageSize[1]} px` : '—'}
        />
        <Fact label={t('admin.model.colorMode')} value={preprocessing.colorMode ?? '—'} />
        <Fact label={t('admin.model.dtype')} value={preprocessing.dtype ?? '—'} />
        <Fact
          label={t('admin.model.inputRange')}
          value={preprocessing.inputRange ? `${preprocessing.inputRange[0]} – ${preprocessing.inputRange[1]}` : '—'}
        />
        <Fact label={t('admin.model.resize')} value={preprocessing.resize ?? '—'} />
        <Fact label={t('admin.model.rescaling')} value={preprocessing.rescaling ?? '—'} />
        <Fact label={t('admin.model.augmentation')} value={preprocessing.augmentation ?? '—'} />
        <Fact
          label={t('admin.model.exif')}
          value={preprocessing.exifTranspose ? t('admin.model.enabled') : t('admin.model.disabled')}
        />
      </dl>
    </SectionCard>
  );
}

function DatasetSection({ insights }: { insights: ModelInsights }) {
  const { t } = useTranslation();
  const { dataset, classes } = insights;
  const largest = Math.max(1, ...classes.map((item) => item.trainCount + item.validCount));

  return (
    <SectionCard
      title={t('admin.model.datasetTitle')}
      description={t('admin.model.datasetDescription')}
    >
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="rounded-xl border border-border bg-accent/20 px-3.5 py-2.5 text-sm">
          <span className="text-muted">{t('admin.model.trainTotal')}: </span>
          <span className="font-semibold text-forest">{dataset.trainTotal}</span>
        </div>
        <div className="rounded-xl border border-border bg-accent/20 px-3.5 py-2.5 text-sm">
          <span className="text-muted">{t('admin.model.validTotal')}: </span>
          <span className="font-semibold text-forest">{dataset.validTotal}</span>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-3 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-primary" />
          {t('admin.model.trainCount')}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-lime" />
          {t('admin.model.validCount')}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wide text-muted">
              <th scope="col" className="px-2 py-2">{t('admin.model.className')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('admin.model.trainCount')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('admin.model.validCount')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('admin.model.classWeight')}</th>
              <th scope="col" className="px-2 py-2">{t('admin.model.share')}</th>
            </tr>
          </thead>
          <tbody>
            {classes.map((item) => {
              const total = item.trainCount + item.validCount;
              return (
                <tr key={item.name} className="border-t border-border">
                  <th scope="row" className="px-2 py-2.5 font-medium text-foreground">
                    {formatLabel(item.name)}
                  </th>
                  <td className="px-2 py-2.5 text-right tabular-nums">{item.trainCount}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">{item.validCount}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatDecimal(item.classWeight, 3)}
                  </td>
                  <td className="px-2 py-2.5">
                    <div className="flex items-center gap-2">
                      <div
                        className="flex h-2 w-32 overflow-hidden rounded-full bg-accent"
                        role="img"
                        aria-label={t('admin.model.shareAria', {
                          className: formatLabel(item.name),
                          train: item.trainCount,
                          valid: item.validCount,
                        })}
                      >
                        <div
                          className="h-full bg-primary"
                          style={{ width: `${Math.round((item.trainCount / largest) * 100)}%` }}
                        />
                        <div
                          className="h-full bg-lime"
                          style={{ width: `${Math.round((item.validCount / largest) * 100)}%` }}
                        />
                      </div>
                      <span className="text-xs text-muted tabular-nums">{total}</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}

function TrainingSection({ insights }: { insights: ModelInsights }) {
  const { t } = useTranslation();
  const { bundle } = insights;
  const fineTuning = bundle.fineTuning;
  const stageLosses = Object.entries(bundle.stageValidationLosses);

  return (
    <SectionCard
      title={t('admin.model.trainingTitle')}
      description={t('admin.model.trainingDescription')}
    >
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Fact label={t('admin.model.fineTuneEpochs')} value={fineTuning?.epochs ?? '—'} />
        <Fact label={t('admin.model.fineTuneLayers')} value={fineTuning?.requestedLayers ?? '—'} />
        <Fact
          label={t('admin.model.fineTuneSelected')}
          value={fineTuning ? fineTuning.selectedLayers.length : '—'}
        />
        <Fact label={t('admin.model.learningRate')} value={fineTuning ? formatDecimal(fineTuning.learningRate, 6) : '—'} />
        <Fact
          label={t('admin.model.batchNormFrozen')}
          value={fineTuning ? (fineTuning.batchNormalizationFrozen ? t('admin.model.yes') : t('admin.model.no')) : '—'}
        />
        <Fact
          label={t('admin.model.stageLosses')}
          value={
            stageLosses.length
              ? stageLosses.map(([stage, loss]) => `${stage}: ${formatDecimal(loss, 4)}`).join(' · ')
              : '—'
          }
        />
      </dl>

      {Object.keys(bundle.versions).length > 0 && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            {t('admin.model.versionsTitle')}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {Object.entries(bundle.versions).map(([name, version]) => (
              <span
                key={name}
                className="rounded-full border border-border bg-accent/30 px-2.5 py-1 text-xs text-foreground"
              >
                {name} {version}
              </span>
            ))}
          </div>
        </div>
      )}
    </SectionCard>
  );
}

function ThresholdSection({ insights }: { insights: ModelInsights }) {
  const { t } = useTranslation();
  const { threshold } = insights;

  return (
    <SectionCard
      title={t('admin.model.thresholdTitle')}
      description={t('admin.model.thresholdDescription')}
      actions={
        <Link
          to="/admin/model/evaluation"
          className="text-sm font-semibold text-primary underline-offset-2 hover:underline"
        >
          {t('admin.model.evaluationLink')}
        </Link>
      }
    >
      <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Fact label={t('admin.model.thresholdValue')} value={formatPercent(threshold.value)} />
        <Fact label={t('admin.model.thresholdSource')} value={threshold.source ?? '—'} />
        <Fact label={t('admin.model.thresholdUtility')} value={formatDecimal(threshold.utility, 3)} />
        <Fact label={t('admin.model.thresholdObjective')} value={threshold.objective ?? '—'} />
      </dl>
    </SectionCard>
  );
}

export function AdminModelPage() {
  const { t } = useTranslation();
  const query = useAdminModelInsightsQuery();

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">
            {t('admin.model.kicker')}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-forest sm:text-3xl">
            {t('admin.model.title')}
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-muted">{t('admin.model.description')}</p>
        </div>
        <AdminModelTabs />
      </header>

      {query.isPending && (
        <p role="status" className="text-sm text-muted">{t('admin.model.loading')}</p>
      )}

      {query.isError && (
        <div role="alert" className="rounded-2xl border border-danger/30 bg-danger/5 p-4">
          <p className="text-sm font-semibold text-danger">{t('admin.model.loadError')}</p>
          <p className="mt-1 text-sm text-muted">
            {query.error instanceof Error ? query.error.message : t('admin.model.pleaseTryAgain')}
          </p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="mt-3 min-h-11 rounded-xl border border-danger/40 bg-surface px-4 text-sm font-semibold text-danger hover:bg-danger/10"
          >
            {t('admin.model.tryAgain')}
          </button>
        </div>
      )}

      {query.data && (
        <>
          <KpiStrip insights={query.data} />
          <PipelineOverview />
          <QualityFlags insights={query.data} />
          <BundleSection insights={query.data} />
          <InputContractSection insights={query.data} />
          <DatasetSection insights={query.data} />
          <TrainingSection insights={query.data} />
          <ThresholdSection insights={query.data} />
        </>
      )}
    </div>
  );
}
