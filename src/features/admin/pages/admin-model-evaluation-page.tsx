import { Link } from '@tanstack/react-router';
import { useTranslation } from '@/shared/i18n/i18n';
import { useAdminModelInsightsQuery } from '../api/admin-queries';
import { AdminModelTabs } from '../components/admin-model-tabs';
import {
  MetricTile,
  SectionCard,
  formatDecimal,
  formatLabel,
  formatPercent,
} from '../components/model-metric';
import type { ModelClassInsight, ModelEvaluation } from '../model/admin-types';

function heatClass(value: number, max: number): string {
  if (value === 0) return 'bg-transparent';
  const ratio = value / max;
  if (ratio >= 0.75) return 'bg-primary/45';
  if (ratio >= 0.5) return 'bg-primary/30';
  if (ratio >= 0.25) return 'bg-primary/20';
  return 'bg-primary/10';
}

function ConfusionMatrixTable({
  caption,
  rowHeading,
  columnHeading,
  matrix,
  rowLabels,
  columnLabels,
}: {
  caption: string;
  rowHeading: string;
  columnHeading: string;
  matrix: number[][];
  rowLabels: string[];
  columnLabels: string[];
}) {
  const max = Math.max(1, ...matrix.flat());
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className="px-2 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
              {rowHeading} \ {columnHeading}
            </th>
            {columnLabels.map((label) => (
              <th
                key={label}
                scope="col"
                className="whitespace-nowrap px-2 py-2 text-center text-xs font-semibold text-muted"
              >
                {formatLabel(label)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rowLabels.map((rowLabel, rowIndex) => (
            <tr key={rowLabel}>
              <th
                scope="row"
                className="whitespace-nowrap px-2 py-1.5 text-xs font-medium text-foreground"
              >
                {formatLabel(rowLabel)}
              </th>
              {columnLabels.map((columnLabel, columnIndex) => {
                const value = matrix[rowIndex]?.[columnIndex] ?? 0;
                return (
                  <td
                    key={columnLabel}
                    title={`${formatLabel(rowLabel)} → ${formatLabel(columnLabel)}: ${value}`}
                    className={`px-2 py-1.5 text-center text-xs tabular-nums text-forest ${heatClass(value, max)}`}
                  >
                    {value}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MetricsSection({ evaluation }: { evaluation: ModelEvaluation }) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
        hint={t('admin.evaluation.acceptedCount', { accepted: evaluation.accepted, samples: evaluation.samples })}
      />
      <MetricTile
        label={t('admin.evaluation.acceptedAccuracy')}
        value={formatPercent(evaluation.acceptedAccuracy)}
        hint={t('admin.evaluation.rejectedCount', { rejected: evaluation.rejected })}
      />
    </div>
  );
}

function PerClassSection({ classes }: { classes: ModelClassInsight[] }) {
  const { t } = useTranslation();
  return (
    <SectionCard
      title={t('admin.evaluation.perClassTitle')}
      description={t('admin.evaluation.perClassDescription')}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wide text-muted">
              <th scope="col" className="px-2 py-2">{t('admin.evaluation.class')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('admin.evaluation.precision')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('admin.evaluation.recall')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('admin.evaluation.f1')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('admin.evaluation.support')}</th>
              <th scope="col" className="px-2 py-2 text-right">{t('admin.evaluation.rejectedColumn')}</th>
            </tr>
          </thead>
          <tbody>
            {classes.map((item) => (
              <tr key={item.name} className="border-t border-border">
                <th scope="row" className="px-2 py-2.5 font-medium text-foreground">
                  {formatLabel(item.name)}
                </th>
                <td className="px-2 py-2.5 text-right tabular-nums">{formatPercent(item.precision)}</td>
                <td className="px-2 py-2.5 text-right tabular-nums">
                  <span className="inline-flex items-center justify-end gap-2">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-16 overflow-hidden rounded-full bg-accent"
                    >
                      <span
                        className="block h-full rounded-full bg-primary"
                        style={{ width: `${Math.round((item.recall ?? 0) * 100)}%` }}
                      />
                    </span>
                    {formatPercent(item.recall)}
                  </span>
                </td>
                <td className="px-2 py-2.5 text-right tabular-nums">{formatDecimal(item.f1, 3)}</td>
                <td className="px-2 py-2.5 text-right tabular-nums">{item.support}</td>
                <td className="px-2 py-2.5 text-right tabular-nums">{item.rejected}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );
}

function MatricesSection({
  evaluation,
  classes,
}: {
  evaluation: ModelEvaluation;
  classes: ModelClassInsight[];
}) {
  const { t } = useTranslation();
  const fallbackLabels = classes.map((item) => item.name);
  const rowLabels = evaluation.confusionMatrixAxes.length
    ? evaluation.confusionMatrixAxes
    : fallbackLabels;
  const selectiveColumns = evaluation.selectiveColumns.length
    ? evaluation.selectiveColumns
    : [...fallbackLabels, 'rejected'];

  return (
    <>
      <SectionCard
        title={t('admin.evaluation.confusionTitle')}
        description={t('admin.evaluation.confusionDescription')}
      >
        <ConfusionMatrixTable
          caption={t('admin.evaluation.confusionTitle')}
          rowHeading={t('admin.evaluation.trueClass')}
          columnHeading={t('admin.evaluation.predictedClass')}
          matrix={evaluation.confusionMatrix}
          rowLabels={rowLabels}
          columnLabels={rowLabels}
        />
      </SectionCard>

      <SectionCard
        title={t('admin.evaluation.selectiveTitle')}
        description={t('admin.evaluation.selectiveDescription')}
      >
        <ConfusionMatrixTable
          caption={t('admin.evaluation.selectiveTitle')}
          rowHeading={t('admin.evaluation.trueClass')}
          columnHeading={t('admin.evaluation.outcome')}
          matrix={evaluation.selectiveConfusionMatrix}
          rowLabels={rowLabels}
          columnLabels={selectiveColumns}
        />
        <div className="mt-4 space-y-1 text-xs text-muted">
          {evaluation.metricScope && <p>{t('admin.evaluation.metricScope')}: {evaluation.metricScope}</p>}
          {evaluation.rejectionSemantics && (
            <p>{t('admin.evaluation.rejectionSemantics')}: {evaluation.rejectionSemantics}</p>
          )}
        </div>
      </SectionCard>
    </>
  );
}

export function AdminModelEvaluationPage() {
  const { t } = useTranslation();
  const query = useAdminModelInsightsQuery();

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">
            {t('admin.evaluation.kicker')}
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-forest sm:text-3xl">
            {t('admin.evaluation.title')}
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-muted">
            {t('admin.evaluation.description')}
          </p>
        </div>
        <Link
          to="/admin/model"
          className="min-h-11 content-center text-sm font-semibold text-primary underline-offset-2 hover:underline"
        >
          {t('admin.evaluation.backToModel')}
        </Link>
      </header>

      <AdminModelTabs />

      {query.isPending && (
        <p role="status" className="text-sm text-muted">{t('admin.evaluation.loading')}</p>
      )}

      {query.isError && (
        <div role="alert" className="rounded-2xl border border-danger/30 bg-danger/5 p-4">
          <p className="text-sm font-semibold text-danger">{t('admin.evaluation.loadError')}</p>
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

      {query.data && !query.data.evaluation && (
        <div className="rounded-2xl border border-border bg-surface p-5 text-sm text-muted">
          {t('admin.evaluation.unavailable')}
        </div>
      )}

      {query.data && query.data.evaluation && (
        <>
          <p className="text-sm text-muted">
            {t('admin.evaluation.splitNote', {
              split: query.data.evaluation.split ?? '—',
              samples: query.data.evaluation.samples,
              threshold: formatPercent(query.data.threshold.value),
            })}
          </p>
          <MetricsSection evaluation={query.data.evaluation} />
          <PerClassSection classes={query.data.classes} />
          <MatricesSection evaluation={query.data.evaluation} classes={query.data.classes} />
        </>
      )}
    </div>
  );
}
