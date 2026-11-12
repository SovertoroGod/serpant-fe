import { useEffect, useState } from 'react';
import { checkHealth, getApiConfig } from './api';

const apiConfig = getApiConfig(import.meta.env.VITE_API_BASE_URL);
const checking = { status: 'checking', message: 'Waiting for the API health response…' } as const;
const statusLabels = { checking: 'Checking', connected: 'Connected', error: 'Error' };
type HealthState = { status: keyof typeof statusLabels; message: string };

export default function App() {
  const [attempt, setAttempt] = useState(0);
  const [health, setHealth] = useState<HealthState>(
    apiConfig.ok ? checking : { status: 'error', message: apiConfig.error },
  );

  useEffect(() => {
    if (!apiConfig.ok) return;
    const controller = new AbortController();
    setHealth(checking);

    checkHealth(apiConfig.baseUrl, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setHealth({ status: 'connected', message: `${result.service} reports that it is healthy.` });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setHealth({
            status: 'error',
            message: error instanceof Error ? error.message : 'The health check failed. Try again.',
          });
        }
      });

    return () => controller.abort();
  }, [attempt]);

  function retry() {
    setHealth(checking);
    setAttempt((current) => current + 1);
  }

  return (
    <main>
      <header>
        <p className="eyebrow">Serpent Snap</p>
        <h1>Frontend scaffold</h1>
        <p className="intro">
          A minimal React starter, separate from the Flask backend.
          This screen checks the API connection; product features are not implemented yet.
        </p>
      </header>

      <section className="health-panel" aria-labelledby="health-heading">
        <h2 id="health-heading">API connection</h2>
        <dl>
          <div>
            <dt>Configured API origin</dt>
            <dd><code>{apiConfig.ok ? apiConfig.origin : 'Not configured or invalid'}</code></dd>
          </div>
          {apiConfig.ok && (
            <div>
              <dt>Health endpoint</dt>
              <dd><code>GET {apiConfig.baseUrl}/health</code></dd>
            </div>
          )}
        </dl>

        <div className="health-status" data-state={health.status} role="status" aria-live="polite" aria-atomic="true">
          <p className="status-label">{statusLabels[health.status]}</p>
          <p>{health.message}</p>
        </div>

        <button type="button" onClick={retry} disabled={health.status === 'checking' || !apiConfig.ok}>
          {health.status === 'checking' ? 'Checking API…' : health.status === 'error' ? 'Retry connection' : 'Check again'}
        </button>
        <p className="hint">
          API URLs are public build-time configuration. Never put secrets in <code>VITE_*</code> variables.
        </p>
      </section>
    </main>
  );
}
