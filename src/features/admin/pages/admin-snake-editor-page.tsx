import { Link, useBlocker, useNavigate, useParams } from '@tanstack/react-router';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { isSpeciesLabel, SPECIES_META_BY_LABEL } from '@/features/home/data/species';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/shared/i18n/i18n';
import type { MessageKey } from '@/shared/i18n/messages/en';
import type { TranslationParams } from '@/shared/i18n/i18n';
import { useAdminSpeciesCardsQuery, useUpdateSpeciesCardMutation } from '../api/admin-queries';
import {
  CARD_FIELD_LIMITS,
  type AdminSpeciesSlot,
  type SpeciesCardContent,
} from '../model/admin-types';

type FieldErrors = Partial<Record<keyof SpeciesCardContent, string>>;
type Translator = (key: MessageKey, params?: TranslationParams) => string;

const EMPTY_CONTENT: SpeciesCardContent = {
  commonName: '',
  scientificName: '',
  description: '',
  habitat: '',
  coexistence: '',
};

function validateContent(values: SpeciesCardContent, t: Translator): FieldErrors {
  const errors: FieldErrors = {};
  const checks: { key: keyof SpeciesCardContent; labelKey: MessageKey; max: number }[] = [
    { key: 'commonName', labelKey: 'admin.editor.fieldCommon', max: CARD_FIELD_LIMITS.commonName },
    { key: 'scientificName', labelKey: 'admin.editor.fieldScientific', max: CARD_FIELD_LIMITS.scientificName },
    { key: 'description', labelKey: 'admin.editor.fieldDescription', max: CARD_FIELD_LIMITS.description },
    { key: 'habitat', labelKey: 'admin.editor.fieldHabitat', max: CARD_FIELD_LIMITS.habitat },
    { key: 'coexistence', labelKey: 'admin.editor.fieldCoexistence', max: CARD_FIELD_LIMITS.coexistence },
  ];

  for (const { key, labelKey, max } of checks) {
    const label = t(labelKey);
    const trimmed = values[key].trim();
    if (!trimmed) {
      errors[key] = t('admin.editor.required', { label });
    } else if (trimmed.length > max) {
      errors[key] = t('admin.editor.maxLength', { label, max });
    }
  }
  return errors;
}

function EditorForm({ slot }: { slot: AdminSpeciesSlot }) {
  const { t } = useTranslation();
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
      return !window.confirm(t('admin.editor.unsaved'));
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

    const errors = validateContent(values, t);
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
      setSubmitError(error instanceof Error ? error.message : t('admin.editor.saveFailed'));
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
            {t('admin.editor.back')}
          </Link>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-forest">
            {slot.content
              ? t('admin.editor.editTitle', { name: slot.content.commonName })
              : t('admin.editor.addTitle', { label: slot.label })}
          </h1>
        </div>
      </div>

      <section aria-label={t('admin.editor.metaAria')} className="rounded-2xl border border-border bg-surface p-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <div
            role="img"
            aria-label={t('admin.editor.illustrationAlt', { label: slot.label })}
            data-art={slot.artIndex}
            className="home-species-art h-36 w-full shrink-0 rounded-xl sm:w-52"
          />
          <div className="space-y-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-forest">
                {t('admin.snakes.slotShort', { number: String(slot.artIndex + 1).padStart(2, '0') })}
              </span>
              <span className="rounded-full border border-border px-3 py-1 font-mono text-xs text-foreground">
                {slot.label}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  slot.venomous ? 'bg-danger/10 text-danger' : 'bg-primary/10 text-primary'
                }`}
              >
                {slot.venomous ? t('species.filterVenomous') : t('species.filterNonVenomous')}
              </span>
            </div>
            <p className="text-muted">
              {t('admin.editor.canonical')}
            </p>
            {meta.caveat && (
              <p className="rounded-lg bg-accent/60 px-3 py-2 text-xs text-foreground">
                {t('admin.editor.caveat', { caveat: meta.caveat })}
              </p>
            )}
          </div>
        </div>
      </section>

      {saveSuccess && (
        <div role="status" className="rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm font-medium text-forest">
          {t('admin.editor.savedBefore')} <span className="font-mono">{slot.label}</span>{t('admin.editor.savedAfter')}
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
                {t('admin.editor.fieldCommon')}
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
                {t('admin.editor.fieldScientific')}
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
              {t('admin.editor.fieldDescription')}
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
              {t('admin.editor.fieldHabitat')}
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
              {t('admin.editor.fieldCoexistence')}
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
            {t('admin.editor.cancel')}
          </button>
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? t('admin.editor.saving') : t('admin.editor.save')}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function AdminSnakeEditorPage() {
  const { t } = useTranslation();
  const { label } = useParams({ strict: false }) as { label?: string };
  const cardsQuery = useAdminSpeciesCardsQuery();

  if (!isSpeciesLabel(label)) {
    return (
      <div role="alert" className="space-y-4 rounded-2xl border border-border bg-surface p-8">
        <h1 className="text-2xl font-semibold text-forest">{t('admin.editor.unsupportedTitle')}</h1>
        <p className="text-sm text-muted">
          {t('admin.editor.unsupportedText')}
        </p>
        <Link to="/admin/snakes" className="inline-block text-sm font-semibold text-primary underline">
          {t('admin.editor.return')}
        </Link>
      </div>
    );
  }

  if (cardsQuery.isPending) {
    return (
      <div role="status" className="rounded-2xl border border-border bg-surface p-8 text-sm text-muted">
        {t('admin.editor.loading')}
      </div>
    );
  }

  if (cardsQuery.isError) {
    return (
      <div role="alert" className="space-y-4 rounded-2xl border border-danger/30 bg-surface p-8">
        <h1 className="text-xl font-semibold text-forest">{t('admin.editor.loadErrorTitle')}</h1>
        <p className="text-sm text-muted">
          {cardsQuery.error instanceof Error ? cardsQuery.error.message : t('admin.editor.pleaseTryAgain')}
        </p>
        <button
          type="button"
          onClick={() => void cardsQuery.refetch()}
          className="min-h-11 rounded-xl border border-border px-4 py-2 text-sm font-semibold text-primary hover:bg-accent"
        >
          {t('app.tryAgain')}
        </button>
      </div>
    );
  }

  const slot = cardsQuery.data.cards.find((item) => item.label === label);
  if (!slot) {
    return (
      <div role="alert" className="space-y-4 rounded-2xl border border-border bg-surface p-8">
        <h1 className="text-2xl font-semibold text-forest">{t('admin.editor.notFound')}</h1>
        <Link to="/admin/snakes" className="inline-block text-sm font-semibold text-primary underline">
          {t('admin.editor.return')}
        </Link>
      </div>
    );
  }

  return <EditorForm key={`${slot.label}:${slot.updatedAt ?? 'empty'}`} slot={slot} />;
}
