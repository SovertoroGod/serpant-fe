import { useId, useState, type ReactNode } from 'react';
import { Button } from '@/shared/ui/button';
import { translate, useTranslation, type Language } from '@/shared/i18n/i18n';
import { AuthShell } from './auth-shell';
import { isAuthError, type FieldErrors } from '../model/auth-types';

type FieldProps = {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  type?: 'text' | 'email' | 'password';
  hint?: string;
  error?: string;
  disabled?: boolean;
  autoFocus?: boolean;
};

function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <p id={id} className="text-sm font-medium text-danger">
      {message}
    </p>
  );
}

export function TextField({
  label,
  name,
  value,
  onChange,
  autoComplete,
  type = 'text',
  hint,
  error,
  disabled,
  autoFocus,
  endAdornment,
}: FieldProps & { endAdornment?: ReactNode }) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      <div className="relative">
      <input
        id={id}
        name={name}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined}
        className={`min-h-11 w-full rounded-xl border bg-surface px-4 py-2.5 text-base ${
          error ? 'border-danger' : 'border-border'
        } ${endAdornment ? 'pr-14' : ''}`}
      />
      {endAdornment ? <div className="absolute inset-y-0 right-1 flex items-center">{endAdornment}</div> : null}
      </div>
      {hint ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {error ? <FieldError id={errorId} message={error} /> : null}
    </div>
  );
}

export function PasswordField(props: Omit<FieldProps, 'type'>) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      endAdornment={
        <button
          type="button"
          disabled={props.disabled}
          onClick={() => setVisible((current) => !current)}
          className="inline-flex size-11 items-center justify-center rounded-lg text-muted transition-colors hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
          aria-label={visible ? t('auth.hidePassword') : t('auth.showPassword')}
          title={visible ? t('auth.hidePassword') : t('auth.showPassword')}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="size-5">
            {visible ? (
              <>
                <path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A11 11 0 0 1 12 5c7 0 10 7 10 7a18 18 0 0 1-3.2 4.2M6.2 6.2A18 18 0 0 0 2 12s3 7 10 7a11 11 0 0 0 5.8-1.8" />
              </>
            ) : (
              <>
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
              </>
            )}
          </svg>
        </button>
      }
    />
  );
}

export function FormErrorSummary({
  errors,
  formError,
}: {
  errors: FieldErrors;
  formError: string | null;
}) {
  const { t } = useTranslation();
  const messages = [...Object.values(errors).filter((message): message is string => Boolean(message)), formError]
    .filter((message): message is string => Boolean(message));
  if (messages.length === 0) return null;
  return (
    <div role="alert" className="rounded-xl border border-danger/40 bg-danger/5 p-4">
      <p className="font-semibold text-danger">
        {messages.length === 1 ? t('auth.errorOne') : t('auth.errorMany')}
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-danger">
        {messages.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    </div>
  );
}

export function AuthPage({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <AuthShell title={title} description={description} footer={footer}>
      {children}
    </AuthShell>
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Button type="submit" disabled={pending} className="w-full" aria-busy={pending}>
      {pending ? t('auth.pleaseWait') : children}
    </Button>
  );
}

/** Safe, human-readable message for any failure thrown by the auth layer. */
export function authErrorMessage(error: unknown, language: Language = 'en'): string {
  if (isAuthError(error)) return error.message;
  if (error instanceof Error && error.name === 'AbortError') {
    return translate(language, 'auth.cancelled');
  }
  return translate(language, 'auth.genericError');
}
