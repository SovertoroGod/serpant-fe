import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useSessionStore } from '@/features/auth/model/session-store';
import { historyKeys } from '@/features/history/api/history-queries';
import { useTranslation } from '@/shared/i18n/i18n';
import { ImageUpload } from '../components/image-upload';
import { PredictionResultPanel } from '../components/prediction-result';
import { predictImage } from '../api/prediction-client';
import {
  isPredictionError,
  validateImageFile,
  type PredictionResult,
} from '../model/prediction-types';

interface RunInput {
  file: File;
  controller: AbortController;
}

export function IdentifyPage() {
  const { t, language } = useTranslation();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);
  const activeController = useRef<AbortController | null>(null);
  const queryClient = useQueryClient();
  const authenticated = useSessionStore((state) => state.status === 'authenticated');

  const mutation = useMutation<PredictionResult, unknown, RunInput>({
    mutationFn: ({ file: selected, controller }) =>
      predictImage(selected, {
        filename: selected.name,
        signal: controller.signal,
        token: useSessionStore.getState().token,
      }),
    onSuccess: (data) => {
      if (data.historyId) {
        void queryClient.invalidateQueries({ queryKey: historyKeys.all });
      }
    },
    retry: 0,
  });

  useEffect(
    () => () => {
      activeController.current?.abort();
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      previewRef.current = null;
    },
    [],
  );

  function swapPreview(next: string | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = next;
    setPreviewUrl(next);
  }

  function handleSelect(selected: File) {
    const message = validateImageFile(selected, language);
    if (message) {
      setSelectionError(message);
      return;
    }
    activeController.current?.abort();
    mutation.reset();
    setFile(selected);
    swapPreview(URL.createObjectURL(selected));
    setSelectionError(null);
  }

  function handleClear() {
    activeController.current?.abort();
    mutation.reset();
    setFile(null);
    swapPreview(null);
    setSelectionError(null);
  }

  function handleIdentify() {
    if (!file || mutation.isPending) return;
    activeController.current?.abort();
    const controller = new AbortController();
    activeController.current = controller;
    mutation.mutate({ file, controller });
  }

  const errorMessage = mutation.isError
    ? isPredictionError(mutation.error)
      ? mutation.error.message
      : t('identify.errorFallback')
    : null;
  const result = mutation.data;

  return (
    <div className="space-y-10">
      <header className="space-y-4">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          {t('identify.eyebrow')}
        </p>
        <h1 className="max-w-2xl text-3xl font-semibold tracking-tight text-forest sm:text-4xl">
          {t('identify.title')}
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-muted">
          {t('identify.intro')}
        </p>
      </header>

      <div className="rounded-2xl border border-warning-ink/30 bg-warning-surface p-5 text-sm leading-relaxed text-warning-ink">
        <p className="font-semibold">{t('identify.infoStrong')}</p>
        <p className="mt-1">
          {t('identify.infoText')}
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <ImageUpload
            file={file}
            previewUrl={previewUrl}
            disabled={mutation.isPending}
            onSelect={handleSelect}
            onClear={handleClear}
          />

          {selectionError ? (
            <p role="alert" className="text-sm font-semibold text-warning-ink">
              {selectionError}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleIdentify}
              disabled={!file || mutation.isPending}
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {mutation.isPending ? t('identify.identifying') : t('identify.identifyButton')}
            </button>
            <p aria-live="polite" className="text-sm text-muted">
              {mutation.isPending
                ? t('identify.pendingNote')
                : t('identify.idleNote')}
            </p>
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="rounded-2xl border border-warning-ink/30 bg-warning-surface p-5 text-sm leading-relaxed text-warning-ink"
            >
              <p className="font-semibold">{t('identify.errorTitle')}</p>
              <p className="mt-1">{errorMessage}</p>
              <p className="mt-2 text-xs">
                {t('identify.errorKeep')}
              </p>
            </div>
          ) : null}

          {result ? (
            <>
              <PredictionResultPanel result={result} onReset={handleClear} />
              {authenticated ? (
                result.historyId ? (
                  <p role="status" className="rounded-2xl border border-primary/30 bg-primary/5 p-4 text-sm text-forest">
                    {t('identify.saved')}{' '}
                    <Link to="/account" className="font-semibold underline underline-offset-4">
                      {t('identify.viewHistory')}
                    </Link>
                  </p>
                ) : (
                  <p role="alert" className="rounded-2xl border border-warning-ink/30 bg-warning-surface p-4 text-sm text-warning-ink">
                    {t('identify.saveFailed')}
                  </p>
                )
              ) : null}
            </>
          ) : null}
        </div>

        <aside className="space-y-6 text-sm leading-relaxed text-muted">
          <section className="rounded-2xl border border-border bg-surface p-6">
            <h2 className="text-base font-semibold text-forest">{t('identify.modelTitle')}</h2>
            <ul className="mt-3 space-y-2">
              <li>{t('identify.model1')}</li>
              <li>{t('identify.model2')}</li>
              <li>{t('identify.model3')}</li>
            </ul>
          </section>
          <section className="rounded-2xl border border-border bg-surface p-6">
            <h2 className="text-base font-semibold text-forest">{t('identify.cannotTitle')}</h2>
            <ul className="mt-3 space-y-2">
              <li>{t('identify.cannot1')}</li>
              <li>{t('identify.cannot2')}</li>
              <li>{t('identify.cannot3')}</li>
            </ul>
          </section>
          <section className="rounded-2xl border border-border bg-accent/40 p-6">
            <h2 className="text-base font-semibold text-forest">{t('identify.betterPhotoTitle')}</h2>
            <p className="mt-2">
              {t('identify.betterPhotoText')}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
