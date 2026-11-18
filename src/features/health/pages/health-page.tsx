import { useQuery } from '@tanstack/react-query';
import { getApiConfig } from '@/shared/api/config';
import { Button } from '@/shared/ui/button';
import { useUiStore } from '@/shared/stores/ui-store';
import { healthQueryOptions } from '../api/health-query';

const config = getApiConfig(import.meta.env.VITE_API_BASE_URL);

export function HealthPage() {
  const detailsOpen = useUiStore((state) => state.connectionDetailsOpen);
  const toggleDetails = useUiStore((state) => state.toggleConnectionDetails);
  const health = useQuery({
    ...healthQueryOptions(config.ok ? config.baseUrl : ''),
    enabled: config.ok,
  });
  const status = !config.ok ? 'Configuration needed' : health.isFetching ? 'Checking connection' : health.isError ? 'Connection unavailable' : health.isSuccess ? 'API connected' : 'Waiting';
  const message = !config.ok ? config.error : health.isError ? health.error.message : health.isSuccess ? `${health.data.service} reports that it is healthy.` : 'Contacting the Flask backend.';

  return (
    <div className="space-y-8">
      <header className="max-w-2xl space-y-4">
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">Workspace / Overview</p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">A clear foundation for Serpent Snap.</h1>
        <p className="text-lg leading-relaxed text-muted">Your frontend workspace is ready for feature development. Start by checking the connection to your backend.</p>
      </header>
      <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8" aria-labelledby="connection-title">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h2 id="connection-title" className="text-xl font-semibold">API connection</h2>
          <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-primary">Development workspace</span>
        </div>
        <div role="status" aria-live="polite" aria-atomic="true" className="space-y-2">
          <p className={`font-semibold ${!config.ok || health.isError ? 'text-danger' : 'text-primary'}`}>{status}</p>
          <p className="break-words text-muted">{message}</p>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Button onClick={() => void health.refetch()} disabled={!config.ok || health.isFetching}>{health.isFetching ? 'Checking…' : 'Check connection'}</Button>
          <button type="button" onClick={toggleDetails} aria-expanded={detailsOpen} aria-controls="connection-details" className="min-h-11 rounded-lg px-3 font-medium text-primary underline-offset-4 hover:underline">{detailsOpen ? 'Hide details' : 'Connection details'}</button>
        </div>
        <div id="connection-details" hidden={!detailsOpen} className="mt-6 border-t border-border pt-5 text-sm text-muted">
          <p>API origin: <code>{config.ok ? config.origin : 'Not configured'}</code></p>
          <p className="mt-2">API URLs are public build-time configuration. Never put secrets in <code>VITE_*</code> variables.</p>
        </div>
      </section>
    </div>
  );
}
