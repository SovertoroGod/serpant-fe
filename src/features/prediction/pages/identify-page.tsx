import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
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
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);
  const activeController = useRef<AbortController | null>(null);

  const mutation = useMutation<PredictionResult, unknown, RunInput>({
    mutationFn: ({ file: selected, controller }) =>
      predictImage(selected, { filename: selected.name, signal: controller.signal }),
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
    const message = validateImageFile(selected);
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
      : 'The prediction could not be completed. Try again in a moment.'
    : null;
  const result = mutation.data;

  return (
    <div className="space-y-10">
      <header className="space-y-4">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          Photo identification
        </p>
        <h1 className="max-w-2xl text-3xl font-semibold tracking-tight text-forest sm:text-4xl">
          Identify a snake from a photo
        </h1>
        <p className="max-w-2xl text-base leading-relaxed text-muted">
          Upload one clear photo and the trained model will suggest one of its six categories — or
          tell you when it cannot decide. Treat every answer as a hint, never as a verified
          identification.
        </p>
      </header>

      <div className="rounded-2xl border border-warning-ink/30 bg-warning-surface p-5 text-sm leading-relaxed text-warning-ink">
        <p className="font-semibold">Informational only.</p>
        <p className="mt-1">
          Do not approach or handle a snake based on this result. If a bite is suspected, seek
          urgent medical care; do not wait for identification.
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
              {mutation.isPending ? 'Identifying…' : 'Identify image'}
            </button>
            <p aria-live="polite" className="text-sm text-muted">
              {mutation.isPending
                ? 'Running the model. This can take a few seconds.'
                : 'Nothing is uploaded until you press Identify image.'}
            </p>
          </div>

          {errorMessage ? (
            <div
              role="alert"
              className="rounded-2xl border border-warning-ink/30 bg-warning-surface p-5 text-sm leading-relaxed text-warning-ink"
            >
              <p className="font-semibold">The photo could not be identified.</p>
              <p className="mt-1">{errorMessage}</p>
              <p className="mt-2 text-xs">
                Your photo is still selected, so you can retry without choosing it again.
              </p>
            </div>
          ) : null}

          {result ? (
            <PredictionResultPanel result={result} onReset={handleClear} />
          ) : null}
        </div>

        <aside className="space-y-6 text-sm leading-relaxed text-muted">
          <section className="rounded-2xl border border-border bg-surface p-6">
            <h2 className="text-base font-semibold text-forest">What the model does</h2>
            <ul className="mt-3 space-y-2">
              <li>Recognizes six categories plus an unknown class.</li>
              <li>Rejects photos it is not confident about instead of guessing.</li>
              <li>Reports a model score, which is not a probability of being correct.</li>
            </ul>
          </section>
          <section className="rounded-2xl border border-border bg-surface p-6">
            <h2 className="text-base font-semibold text-forest">What it cannot do</h2>
            <ul className="mt-3 space-y-2">
              <li>Confirm an exact species or whether a snake is venomous.</li>
              <li>Tell you that a snake is safe to approach or handle.</li>
              <li>Replace an expert or a qualified rescuer.</li>
            </ul>
          </section>
          <section className="rounded-2xl border border-border bg-accent/40 p-6">
            <h2 className="text-base font-semibold text-forest">A better photo</h2>
            <p className="mt-2">
              Shoot from a safe distance with the whole snake in frame and steady light. Never move
              closer, touch, or corner a snake to improve a photo.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
