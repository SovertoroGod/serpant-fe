import { useId, useRef, useState, type DragEvent } from 'react';

interface ImageUploadProps {
  file: File | null;
  previewUrl: string | null;
  disabled?: boolean;
  onSelect: (file: File) => void;
  onClear: () => void;
}

export function ImageUpload({ file, previewUrl, disabled = false, onSelect, onClear }: ImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const hintId = useId();
  const [dragging, setDragging] = useState(false);

  function handleFiles(files: FileList | null) {
    const next = files?.[0];
    if (next) onSelect(next);
    if (inputRef.current) inputRef.current.value = '';
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    if (disabled) return;
    handleFiles(event.dataTransfer.files);
  }

  return (
    <div className="space-y-4">
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png"
        className="sr-only"
        disabled={disabled}
        aria-describedby={hintId}
        onChange={(event) => handleFiles(event.target.files)}
      />

      {file && previewUrl ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <img
            src={previewUrl}
            alt={`Preview of the selected photo: ${file.name}`}
            className="max-h-[24rem] w-full bg-accent/50 object-contain"
          />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 px-5 py-4">
            <p className="min-w-0 break-all text-sm text-muted">{file.name}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                disabled={disabled}
                className="min-h-11 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-foreground transition-colors hover:bg-accent disabled:opacity-50"
              >
                Replace photo
              </button>
              <button
                type="button"
                onClick={onClear}
                disabled={disabled}
                className="min-h-11 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-muted transition-colors hover:bg-accent disabled:opacity-50"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors sm:p-12 ${
            dragging ? 'border-primary bg-primary/5' : 'border-border bg-surface'
          }`}
        >
          <svg
            aria-hidden="true"
            className="mx-auto size-10 text-primary"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <circle cx="9" cy="10" r="1.6" />
            <path d="m5 18 5-4 3 2.5 3-2.5 3 3" />
          </svg>
          <p className="mt-4 text-base font-semibold text-forest">
            Drop a snake photo here, or choose a file
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">
            One JPEG or PNG photo, up to 7 MiB. Observe from a distance — never approach or handle a
            snake to take a photo.
          </p>
          <label
            htmlFor={inputId}
            aria-disabled={disabled}
            className={`mt-6 inline-flex min-h-12 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover ${
              disabled ? 'pointer-events-none opacity-50' : 'cursor-pointer'
            }`}
          >
            Choose photo
          </label>
        </div>
      )}

      <p id={hintId} className="text-xs leading-relaxed text-muted">
        The photo is sent to the prediction API for this request only. It is not saved to your
        account, and it is not added to the training dataset.
      </p>
    </div>
  );
}
