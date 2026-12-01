import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from '@/shared/i18n/i18n';
import type { Language } from '@/shared/i18n/i18n';
import { Button } from '@/shared/ui/button';
import {
  useAdminAccountsQuery,
  useCreateAdminAccountMutation,
  useDeleteAdminAccountMutation,
  useUpdateAdminAccountMutation,
} from '../api/admin-queries';
import { AdminListFooter } from '../components/admin-list-footer';
import { useAdminSessionStore } from '../model/admin-session-store';
import type {
  AdminAccount,
  AdminAccountSortField,
  AdminAccountsQuery,
} from '../model/admin-types';

const MIN_PASSWORD_LENGTH = 10;

function formatCreatedAt(timestamp: number, language: Language): string {
  return new Date(timestamp * 1000).toLocaleString(language === 'my' ? 'my-MM' : undefined);
}

function SortableHeader({
  field,
  label,
  sort,
  onSort,
}: {
  field: AdminAccountSortField;
  label: string;
  sort: AdminAccountsQuery;
  onSort: (field: AdminAccountSortField) => void;
}) {
  const { t } = useTranslation();
  const active = sort.sort === field;
  const ariaSort: 'ascending' | 'descending' | 'none' = active
    ? sort.order === 'asc'
      ? 'ascending'
      : 'descending'
    : 'none';

  return (
    <th scope="col" aria-sort={ariaSort} className="px-4 py-3">
      <button
        type="button"
        onClick={() => onSort(field)}
        aria-label={t('admin.admins.sortBy', { column: label })}
        className="inline-flex items-center gap-1 font-semibold uppercase tracking-wide text-muted hover:text-foreground"
      >
        {label}
        <span aria-hidden="true" className={active ? 'text-primary' : 'text-muted/50'}>
          {active ? (sort.order === 'asc' ? '▲' : '▼') : '↕'}
        </span>
      </button>
    </th>
  );
}

function CreateAdminForm() {
  const { t } = useTranslation();
  const createMutation = useCreateAdminAccountMutation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError(t('admin.admins.invalidEmail'));
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(t('admin.admins.passwordTooShort', { min: MIN_PASSWORD_LENGTH }));
      return;
    }

    try {
      await createMutation.mutateAsync({ email: trimmedEmail, password });
      setEmail('');
      setPassword('');
      setSuccess(t('admin.admins.created'));
    } catch (mutationError) {
      setError(
        mutationError instanceof Error ? mutationError.message : t('admin.admins.createFailed'),
      );
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-5">
      <h2 className="text-lg font-semibold text-forest">{t('admin.admins.createTitle')}</h2>

      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="new-admin-email" className="mb-1.5 block text-sm font-medium text-foreground">
            {t('admin.admins.emailLabel')}
          </label>
          <input
            id="new-admin-email"
            name="email"
            type="email"
            autoComplete="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={t('admin.admins.emailPlaceholder')}
            disabled={createMutation.isPending}
            className="min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted focus:border-primary disabled:opacity-60"
          />
        </div>

        <div>
          <label htmlFor="new-admin-password" className="mb-1.5 block text-sm font-medium text-foreground">
            {t('admin.admins.passwordLabel')}
          </label>
          <input
            id="new-admin-password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={t('admin.admins.passwordPlaceholder')}
            disabled={createMutation.isPending}
            className="min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted focus:border-primary disabled:opacity-60"
          />
          <p className="mt-1.5 text-xs text-muted">
            {t('admin.admins.passwordHint', { min: MIN_PASSWORD_LENGTH })}
          </p>
        </div>

        {error && (
          <p role="alert" className="text-sm text-danger sm:col-span-2">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="text-sm text-primary sm:col-span-2">
            {success}
          </p>
        )}

        <div className="sm:col-span-2">
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? t('admin.admins.creating') : t('admin.admins.create')}
          </Button>
        </div>
      </form>
    </section>
  );
}

function AdminAccountRow({
  account,
  isSelf,
  language,
}: {
  account: AdminAccount;
  isSelf: boolean;
  language: Language;
}) {
  const { t } = useTranslation();
  const updateMutation = useUpdateAdminAccountMutation();
  const deleteMutation = useDeleteAdminAccountMutation();
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState(account.email);
  const [password, setPassword] = useState('');
  const [active, setActive] = useState(account.isActive);
  const [error, setError] = useState<string | null>(null);

  function startEditing() {
    setEmail(account.email);
    setPassword('');
    setActive(account.isActive);
    setError(null);
    setEditing(true);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError(t('admin.admins.invalidEmail'));
      return;
    }
    if (password && password.length < MIN_PASSWORD_LENGTH) {
      setError(t('admin.admins.passwordTooShort', { min: MIN_PASSWORD_LENGTH }));
      return;
    }

    const changes: { email?: string; password?: string; isActive?: boolean } = {};
    if (trimmedEmail !== account.email) changes.email = trimmedEmail;
    if (password) changes.password = password;
    if (active !== account.isActive) changes.isActive = active;

    if (Object.keys(changes).length === 0) {
      setEditing(false);
      return;
    }

    try {
      await updateMutation.mutateAsync({ adminId: account.id, changes });
      setPassword('');
      setEditing(false);
    } catch (mutationError) {
      setError(
        mutationError instanceof Error ? mutationError.message : t('admin.admins.updateFailed'),
      );
    }
  }

  async function handleRemove() {
    if (!window.confirm(t('admin.admins.removeConfirm', { email: account.email }))) return;
    setError(null);
    try {
      await deleteMutation.mutateAsync(account.id);
    } catch (mutationError) {
      setError(
        mutationError instanceof Error ? mutationError.message : t('admin.admins.removeFailed'),
      );
    }
  }

  if (editing) {
    return (
      <tr className="border-t border-border align-top">
        <td colSpan={4} className="px-4 py-4">
          <form onSubmit={(event) => void handleSave(event)} noValidate className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`admin-email-${account.id}`} className="mb-1 block text-xs font-medium text-muted">
                {t('admin.admins.emailLabel')}
              </label>
              <input
                id={`admin-email-${account.id}`}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={updateMutation.isPending}
                className="min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground focus:border-primary disabled:opacity-60"
              />
            </div>
            <div>
              <label htmlFor={`admin-password-${account.id}`} className="mb-1 block text-xs font-medium text-muted">
                {t('admin.admins.newPasswordLabel')}
              </label>
              <input
                id={`admin-password-${account.id}`}
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={t('admin.admins.newPasswordPlaceholder')}
                disabled={updateMutation.isPending}
                className="min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted focus:border-primary disabled:opacity-60"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={active}
                onChange={(event) => setActive(event.target.checked)}
                disabled={updateMutation.isPending || isSelf}
                className="size-4 rounded border-border"
              />
              {t('admin.admins.activeLabel')}
            </label>
            {error && (
              <p role="alert" className="text-sm text-danger sm:col-span-2">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? t('admin.admins.saving') : t('admin.admins.save')}
              </Button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                disabled={updateMutation.isPending}
                className="min-h-11 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:bg-accent disabled:opacity-60"
              >
                {t('admin.admins.cancel')}
              </button>
            </div>
          </form>
        </td>
      </tr>
    );
  }

  return (
    <tr className="border-t border-border align-middle">
      <td className="px-4 py-3">
        <p className="truncate text-sm font-medium text-foreground">{account.email}</p>
        {isSelf && <p className="text-xs text-muted">{t('admin.admins.you')}</p>}
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            account.isActive ? 'bg-lime/25 text-forest' : 'bg-danger/10 text-danger'
          }`}
        >
          {account.isActive ? t('admin.admins.statusActive') : t('admin.admins.statusInactive')}
        </span>
      </td>
      <td className="px-4 py-3 text-sm text-muted">
        {formatCreatedAt(account.createdAt, language)}
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={startEditing}
            aria-label={t('admin.admins.editAria', { email: account.email })}
            className="min-h-9 rounded-lg border border-border bg-surface px-3 py-1 text-xs font-semibold text-foreground hover:bg-accent"
          >
            {t('admin.admins.edit')}
          </button>
          <button
            type="button"
            onClick={() => void handleRemove()}
            disabled={isSelf || deleteMutation.isPending}
            aria-label={t('admin.admins.removeAria', { email: account.email })}
            className="min-h-9 rounded-lg border border-danger/30 bg-surface px-3 py-1 text-xs font-semibold text-danger hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t('admin.admins.remove')}
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-right text-xs text-danger">
            {error}
          </p>
        )}
      </td>
    </tr>
  );
}

export function AdminAdminsPage() {
  const { t, language } = useTranslation();
  const [sort, setSort] = useState<AdminAccountsQuery>({ sort: 'id', order: 'asc' });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<number>(10);
  const trimmedSearch = search.trim();
  const accountsQuery = useAdminAccountsQuery({ ...sort, q: trimmedSearch, page, perPage });
  const currentAdmin = useAdminSessionStore((state) => state.admin);
  const totalPages = accountsQuery.data?.totalPages ?? 0;

  useEffect(() => {
    if (totalPages > 0 && page > totalPages) setPage(totalPages);
  }, [totalPages, page]);

  function handleSort(field: AdminAccountSortField) {
    setSort((prev) =>
      prev.sort === field
        ? { sort: field, order: prev.order === 'asc' ? 'desc' : 'asc' }
        : { sort: field, order: 'asc' },
    );
    setPage(1);
  }

  function handlePerPageChange(next: number) {
    setPerPage(next);
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">
          {t('admin.admins.kicker')}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-forest">
          {t('admin.admins.title')}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">{t('admin.admins.description')}</p>
      </header>

      <CreateAdminForm />

      <section className="rounded-2xl border border-border bg-surface" aria-label={t('admin.admins.listAria')}>
        <div className="border-b border-border p-4 sm:p-5">
          <div className="w-full sm:max-w-sm">
            <label htmlFor="admin-admins-search" className="mb-1.5 block text-sm font-medium text-foreground">
              {t('admin.admins.searchLabel')}
            </label>
            <input
              id="admin-admins-search"
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder={t('admin.admins.searchPlaceholder')}
              className="min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted focus:border-primary"
            />
          </div>

        </div>

        {accountsQuery.isPending && (
          <p className="px-5 py-8 text-sm text-muted">{t('admin.admins.loading')}</p>
        )}

        {accountsQuery.isError && (
          <div role="alert" className="space-y-3 px-5 py-8">
            <p className="text-sm font-medium text-danger">{t('admin.admins.loadError')}</p>
            <p className="text-sm text-muted">
              {accountsQuery.error instanceof Error
                ? accountsQuery.error.message
                : t('admin.admins.pleaseTryAgain')}
            </p>
            <button
              type="button"
              onClick={() => void accountsQuery.refetch()}
              className="min-h-10 rounded-lg border border-border bg-surface px-3.5 py-1.5 text-sm font-semibold text-foreground hover:bg-accent"
            >
              {t('admin.admins.tryAgain')}
            </button>
          </div>
        )}

        {accountsQuery.data && accountsQuery.data.admins.length === 0 && (
          <p className="px-5 py-8 text-sm text-muted">
            {trimmedSearch ? t('admin.admins.emptySearch') : t('admin.admins.empty')}
          </p>
        )}

        {accountsQuery.data && accountsQuery.data.admins.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse text-left">
              <caption className="sr-only">{t('admin.admins.listAria')}</caption>
              <thead>
                <tr className="bg-accent/40 text-xs font-semibold uppercase tracking-wide text-muted">
                  <SortableHeader
                    field="email"
                    label={t('admin.admins.tableEmail')}
                    sort={sort}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="is_active"
                    label={t('admin.admins.tableStatus')}
                    sort={sort}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="created_at"
                    label={t('admin.admins.tableCreated')}
                    sort={sort}
                    onSort={handleSort}
                  />
                  <th scope="col" className="px-4 py-3 text-right">{t('admin.admins.tableActions')}</th>
                </tr>
              </thead>
              <tbody>
                {accountsQuery.data.admins.map((account) => (
                  <AdminAccountRow
                    key={account.id}
                    account={account}
                    isSelf={account.id === currentAdmin?.id}
                    language={language}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

        {accountsQuery.data && accountsQuery.data.admins.length > 0 && (
          <AdminListFooter
            id="admin-admins-per-page"
            perPage={perPage}
            onPerPageChange={handlePerPageChange}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            labels={{
              perPage: t('admin.admins.perPage'),
              pagination: t('admin.admins.pagination'),
              previous: t('admin.admins.previous'),
              next: t('admin.admins.next'),
              pageNumber: t('admin.admins.pageNumber'),
            }}
          />
        )}
      </section>
    </div>
  );
}
