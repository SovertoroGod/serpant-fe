import { Link, useBlocker, useNavigate, useParams } from '@tanstack/react-router';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { isSpeciesLabel, SPECIES_META_BY_LABEL } from '@/features/home/data/species';
import { Button } from '@/shared/ui/button';
import { useAdminSpeciesCardsQuery, useUpdateSpeciesCardMutation } from '../api/admin-queries';
import {
  CARD_FIELD_LIMITS,
  type AdminSpeciesSlot,
  type SpeciesCardContent,
} from '../model/admin-types';

type FieldErrors = Partial<Record<keyof SpeciesCardContent, string>>;

const EMPTY_CONTENT: SpeciesCardContent = {
  commonName: '',
  scientificName: '',
  description: '',
  habitat: '',
  coexistence: '',
};

function validateContent(values: SpeciesCardContent): FieldErrors {
  const errors: FieldErrors = {};
  const checks: { key: keyof SpeciesCardContent; label: string; max: number }[] = [
    { key: 'commonName', label: 'Common name', max: CARD_FIELD_LIMITS.commonName },
    { key: 'scientificName', label: 'Scientific name', max: CARD_FIELD_LIMITS.scientificName },
    { key: 'description', label: 'Description', max: CARD_FIELD_LIMITS.description },
    { key: 'habitat', label: 'Habitat', max: CARD_FIELD_LIMITS.habitat },
    { key: 'coexistence', label: 'Safe coexistence guidance', max: CARD_FIELD_LIMITS.coexistence },
  ];

  for (const { key, label, max } of checks) {
    const trimmed = values[key].trim();
    if (!trimmed) {
      errors[key] = `${label} is required.`;
    } else if (trimmed.length > max) {
      errors[key] = `${label} must be at most ${max} characters.`;
    }
  }
  return errors;
}

function EditorForm({ slot }: { slot: AdminSpeciesSlot }) {
  const navigate = useNavigate();
  const meta = SPECIES_META_BY_LABEL[slot.label];
  const updateMutation = useUpdateSpeciesCardMutation(slot.label);

  const initialValues = slot.content ?? EMPTY_CONTENT;
  const [values, setValues] = useState<SpeciesCardContent>(initialValues);
  const [savedSnapshot, setSavedSnapshot] = useState<SpeciesCardContent>(initialValues);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const commonNameRef = useRef<HTMLInputElement>(null);
  const scientificNameRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const habitatRef = useRef<HTMLTextAreaElement>(null);
  const coexistenceRef = useRef<HTMLTextAreaElement>(null);
  const bypassBlockerRef = useRef(false);

  const isDirty =
    values.commonName !== savedSnapshot.commonName ||
    values.scientificName !== savedSnapshot.scientificName ||
    values.description !== savedSnapshot.description ||
    values.habitat !== savedSnapshot.habitat ||
    values.coexistence !== savedSnapshot.coexistence;

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  useBlocker({
    shouldBlockFn: () => {
      if (!isDirty || bypassBlockerRef.current) return false;
      return !window.confirm('You have unsaved changes. Leave without saving?');
    },
  });

  function updateField(key: keyof SpeciesCardContent, nextValue: string) {
    setValues((prev) => ({ ...prev, [key]: nextValue }));
    setSaveSuccess(false);
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  }

  function focusFirstError(errors: FieldErrors) {
    if (errors.commonName) commonNameRef.current?.focus();
    else if (errors.scientificName) scientificNameRef.current?.focus();
    else if (errors.description) descriptionRef.current?.focus();
    else if (errors.habitat) habitatRef.current?.focus();
    else if (errors.coexistence) coexistenceRef.current?.focus();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setSaveSuccess(false);

    const errors = validateContent(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      focusFirstError(errors);
      return;
    }

    try {
      const updated = await updateMutation.mutateAsync({
        commonName: values.commonName.trim(),
        scientificName: values.scientificName.trim(),
        description: values.description.trim(),
        habitat: values.habitat.trim(),
        coexistence: values.coexistence.trim(),
      });
      const nextContent = updated.content ?? values;
      setValues(nextContent);
      setSavedSnapshot(nextContent);
      setFieldErrors({});
      setSaveSuccess(true);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Unable to save changes.');
    }
  }

  function handleCancel() {
    bypassBlockerRef.current = true;
    void navigate({ to: '/admin/snakes' });
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/admin/snakes" className="text-sm font-medium text-primary hover:underline">
            ← Back to six species slots
          </Link>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-forest">
            {slot.content ? `Edit ${slot.content.commonName}` : `Add content for ${slot.label}`}
          </h1>
        </div>
      </div>

      <section aria-label="Read-only canonical metadata" className="rounded-2xl border border-border bg-surface p-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <div
            role="img"
            aria-label={`Fixed illustration for ${slot.label}`}
            data-art={slot.artIndex}
            className="home-species-art h-36 w-full shrink-0 rounded-xl sm:w-52"
          />
          <div className="space-y-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-forest">
                Slot {String(slot.artIndex + 1).padStart(2, '0')}
              </span>
              <span className="rounded-full border border-border px-3 py-1 font-mono text-xs text-foreground">
                {slot.label}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  slot.venomous ? 'bg-danger/10 text-danger' : 'bg-primary/10 text-primary'
                }`}
              >
                {slot.venomous ? 'Venomous' : 'Non-venomous'}
              </span>
            </div>
            <p className="text-muted">
              Canonical label, display order, venom classification, and illustration are read-only.
            </p>
            {meta.caveat && (
              <p className="rounded-lg bg-accent/60 px-3 py-2 text-xs text-foreground">
                <strong>Read-only caveat:</strong> {meta.caveat}
              </p>
            )}
          </div>
        </div>
      </section>

      {saveSuccess && (
        <div role="status" className="rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm font-medium text-forest">
          Saved changes to <span className="font-mono">{slot.label}</span>. The public homepage field guide will display this content.
        </div>
      )}

      {submitError && (
        <div role="alert" className="rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger">
          {submitError}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-6 rounded-2xl border border-border bg-surface p-6">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <label htmlFor="field-common-name" className="text-sm font-medium text-foreground">
                Common name
              </label>
              <span className="text-xs text-muted">
                {values.commonName.trim().length}/{CARD_FIELD_LIMITS.commonName}
              </span>
            </div>
            <input
              ref={commonNameRef}
              id="field-common-name"
              type="text"
              disabled={updateMutation.isPending}
              value={values.commonName}
              onChange={(e) => updateField('commonName', e.target.value)}
              aria-invalid={Boolean(fieldErrors.commonName)}
              aria-describedby={fieldErrors.commonName ? 'err-common-name' : undefined}
              className="min-h-12 w-full rounded-xl border border-border bg-surface px-4 text-sm text-foreground focus:border-primary disabled:opacity-60"
            />
            {fieldErrors.commonName && (
              <p id="err-common-name" className="mt-1.5 text-xs text-danger">
                {fieldErrors.commonName}
              </p>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <label htmlFor="field-scientific-name" className="text-sm font-medium text-foreground">
                Scientific display name
              </label>
              <span className="text-xs text-muted">
                {values.scientificName.trim().length}/{CARD_FIELD_LIMITS.scientificName}
              </span>
            </div>
            <input
              ref={scientificNameRef}
              id="field-scientific-name"
              type="text"
              disabled={updateMutation.isPending}
              value={values.scientificName}
              onChange={(e) => updateField('scientificName', e.target.value)}
              aria-invalid={Boolean(fieldErrors.scientificName)}
              aria-describedby={fieldErrors.scientificName ? 'err-scientific-name' : undefined}
              className="min-h-12 w-full rounded-xl border border-border bg-surface px-4 text-sm text-foreground focus:border-primary disabled:opacity-60"
            />
            {fieldErrors.scientificName && (
              <p id="err-scientific-name" className="mt-1.5 text-xs text-danger">
                {fieldErrors.scientificName}
              </p>
            )}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <label htmlFor="field-description" className="text-sm font-medium text-foreground">
              Description
            </label>
            <span className="text-xs text-muted">
              {values.description.trim().length}/{CARD_FIELD_LIMITS.description}
            </span>
          </div>
          <textarea
            ref={descriptionRef}
            id="field-description"
            rows={4}
            disabled={updateMutation.isPending}
            value={values.description}
            onChange={(e) => updateField('description', e.target.value)}
            aria-invalid={Boolean(fieldErrors.description)}
            aria-describedby={fieldErrors.description ? 'err-description' : undefined}
            className="w-full rounded-xl border border-border bg-surface p-4 text-sm text-foreground focus:border-primary disabled:opacity-60"
          />
          {fieldErrors.description && (
            <p id="err-description" className="mt-1.5 text-xs text-danger">
              {fieldErrors.description}
            </p>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <label htmlFor="field-habitat" className="text-sm font-medium text-foreground">
              Habitat
            </label>
            <span className="text-xs text-muted">
              {values.habitat.trim().length}/{CARD_FIELD_LIMITS.habitat}
            </span>
          </div>
          <textarea
            ref={habitatRef}
            id="field-habitat"
            rows={3}
            disabled={updateMutation.isPending}
            value={values.habitat}
            onChange={(e) => updateField('habitat', e.target.value)}
            aria-invalid={Boolean(fieldErrors.habitat)}
            aria-describedby={fieldErrors.habitat ? 'err-habitat' : undefined}
            className="w-full rounded-xl border border-border bg-surface p-4 text-sm text-foreground focus:border-primary disabled:opacity-60"
          />
          {fieldErrors.habitat && (
            <p id="err-habitat" className="mt-1.5 text-xs text-danger">
              {fieldErrors.habitat}
            </p>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <label htmlFor="field-coexistence" className="text-sm font-medium text-foreground">
              Safe coexistence guidance
            </label>
            <span className="text-xs text-muted">
              {values.coexistence.trim().length}/{CARD_FIELD_LIMITS.coexistence}
            </span>
          </div>
          <textarea
            ref={coexistenceRef}
            id="field-coexistence"
            rows={4}
            disabled={updateMutation.isPending}
            value={values.coexistence}
            onChange={(e) => updateField('coexistence', e.target.value)}
            aria-invalid={Boolean(fieldErrors.coexistence)}
            aria-describedby={fieldErrors.coexistence ? 'err-coexistence' : undefined}
            className="w-full rounded-xl border border-border bg-surface p-4 text-sm text-foreground focus:border-primary disabled:opacity-60"
          />
          {fieldErrors.coexistence && (
            <p id="err-coexistence" className="mt-1.5 text-xs text-danger">
              {fieldErrors.coexistence}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border/60 pt-5">
          <button
            type="button"
            disabled={updateMutation.isPending}
            onClick={handleCancel}
            className="min-h-11 rounded-xl border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-foreground hover:bg-accent disabled:opacity-60"
          >
            Cancel
          </button>
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function AdminSnakeEditorPage() {
  const { label } = useParams({ strict: false }) as { label?: string };
  const cardsQuery = useAdminSpeciesCardsQuery();

  if (!isSpeciesLabel(label)) {
    return (
      <div role="alert" className="space-y-4 rounded-2xl border border-border bg-surface p-8">
        <h1 className="text-2xl font-semibold text-forest">Unsupported species slot</h1>
        <p className="text-sm text-muted">
          Only the six canonical model species slots can be edited in this stage.
        </p>
        <Link to="/admin/snakes" className="inline-block text-sm font-semibold text-primary underline">
          Return to six species slots
        </Link>
      </div>
    );
  }

  if (cardsQuery.isPending) {
    return (
      <div role="status" className="rounded-2xl border border-border bg-surface p-8 text-sm text-muted">
        Loading species card…
      </div>
    );
  }

  if (cardsQuery.isError) {
    return (
      <div role="alert" className="space-y-4 rounded-2xl border border-danger/30 bg-surface p-8">
        <h1 className="text-xl font-semibold text-forest">Unable to load species card</h1>
        <p className="text-sm text-muted">
          {cardsQuery.error instanceof Error ? cardsQuery.error.message : 'Please try again.'}
        </p>
        <button
          type="button"
          onClick={() => void cardsQuery.refetch()}
          className="min-h-11 rounded-xl border border-border px-4 py-2 text-sm font-semibold text-primary hover:bg-accent"
        >
          Try again
        </button>
      </div>
    );
  }

  const slot = cardsQuery.data.cards.find((item) => item.label === label);
  if (!slot) {
    return (
      <div role="alert" className="space-y-4 rounded-2xl border border-border bg-surface p-8">
        <h1 className="text-2xl font-semibold text-forest">Species slot not found</h1>
        <Link to="/admin/snakes" className="inline-block text-sm font-semibold text-primary underline">
          Return to six species slots
        </Link>
      </div>
    );
  }

  return <EditorForm key={`${slot.label}:${slot.updatedAt ?? 'empty'}`} slot={slot} />;
}
