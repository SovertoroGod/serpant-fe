import { useQuery } from '@tanstack/react-query';
import { getApiConfig } from '@/shared/api/config';
import { Button } from '@/shared/ui/button';
import { useUiStore } from '@/shared/stores/ui-store';
import { useTranslation } from '@/shared/i18n/i18n';
import { healthQueryOptions } from '../api/health-query';

const config = getApiConfig(import.meta.env.VITE_API_BASE_URL);

export function HealthPage() {
  const { t } = useTranslation();
  const detailsOpen = useUiStore((state) => state.connectionDetailsOpen);
  const toggleDetails = useUiStore((state) => state.toggleConnectionDetails);
  const health = useQuery({
    ...healthQueryOptions(config.ok ? config.baseUrl : ''),
    enabled: config.ok,
  });
  const status = !config.ok ? t('health.statusConfig') : health.isFetching ? t('health.statusChecking') : health.isError ? t('health.statusUnavailable') : health.isSuccess ? t('health.statusConnected') : t('health.statusWaiting');
  const message = !config.ok ? config.error : health.isError ? health.error.message : health.isSuccess ? t('health.messageHealthy', { service: health.data.service }) : t('health.messageContacting');

  return (
    <div className="space-y-8">
      <header className="max-w-2xl space-y-4">
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">{t('health.kicker')}</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">{t('health.title')}</h1>
        <p className="text-lg leading-relaxed text-muted">{t('health.intro')}</p>
      </header>
      <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8" aria-labelledby="connection-title">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h2 id="connection-title" className="text-xl font-semibold">{t('health.apiConnection')}</h2>
          <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-primary">{t('health.devWorkspace')}</span>
        </div>
        <div role="status" aria-live="polite" aria-atomic="true" className="space-y-2">
          <p className={`font-semibold ${!config.ok || health.isError ? 'text-danger' : 'text-primary'}`}>{status}</p>
          <p className="break-words text-muted">{message}</p>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Button onClick={() => void health.refetch()} disabled={!config.ok || health.isFetching}>{health.isFetching ? t('health.checking') : t('health.check')}</Button>
          <button type="button" onClick={toggleDetails} aria-expanded={detailsOpen} aria-controls="connection-details" className="min-h-11 rounded-lg px-3 font-medium text-primary underline-offset-4 hover:underline">{detailsOpen ? t('health.hideDetails') : t('health.connectionDetails')}</button>
        </div>
        <div id="connection-details" hidden={!detailsOpen} className="mt-6 border-t border-border pt-5 text-sm text-muted">
          <p>{t('health.apiOrigin')} <code>{config.ok ? config.origin : t('health.notConfigured')}</code></p>
          <p className="mt-2">{t('health.configNote')}</p>
        </div>
      </section>
    </div>
  );
}
