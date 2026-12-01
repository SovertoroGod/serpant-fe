import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from '@/shared/i18n/i18n';
import type { Language } from '@/shared/i18n/i18n';
import { Button } from '@/shared/ui/button';
import {
  useAdminUsersQuery,
  useCreateAdminUserMutation,
  useDeleteAdminUserMutation,
  useUpdateAdminUserMutation,
} from '../api/admin-queries';
import { AdminListFooter } from '../components/admin-list-footer';
import type {
  AdminUser,
  AdminUsersQuery,
  AdminUserProviderFilter,
  AdminUserSortField,
} from '../model/admin-types';

const MIN_PASSWORD_LENGTH = 10;

function formatCreatedAt(timestamp: number, language: Language): string {
  return new Date(timestamp * 1000).toLocaleString(language === 'my' ? 'my-MM' : undefined);
}

function formatProvider(provider: string): string {
  return provider ? provider.charAt(0).toUpperCase() + provider.slice(1) : provider;
}

function SortableHeader({
  field,
  label,
  sort,
  onSort,
}: {
  field: AdminUserSortField;
  label: string;
  sort: AdminUsersQuery;
  onSort: (field: AdminUserSortField) => void;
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
        aria-label={t('admin.users.sortBy', { column: label })}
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

function CreateUserForm() {
  const { t } = useTranslation();
  const createMutation = useCreateAdminUserMutation();
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError(t('admin.users.invalidEmail'));
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(t('admin.users.passwordTooShort', { min: MIN_PASSWORD_LENGTH }));
      return;
    }

    try {
      await createMutation.mutateAsync({
        email: trimmedEmail,
        password,
        displayName: displayName.trim() || undefined,
      });
      setEmail('');
      setDisplayName('');
      setPassword('');
      setSuccess(t('admin.users.created'));
    } catch (mutationError) {
      setError(
        mutationError instanceof Error ? mutationError.message : t('admin.users.createFailed'),
      );
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-surface p-5">
      <h2 className="text-lg font-semibold text-forest">{t('admin.users.createTitle')}</h2>

      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="mt-4 grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="new-user-email" className="mb-1.5 block text-sm font-medium text-foreground">
            {t('admin.users.emailLabel')}
          </label>
          <input
            id="new-user-email"
            name="email"
            type="email"
            autoComplete="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={t('admin.users.emailPlaceholder')}
            disabled={createMutation.isPending}
            className="min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted focus:border-primary disabled:opacity-60"
          />
        </div>

        <div>
          <label htmlFor="new-user-name" className="mb-1.5 block text-sm font-medium text-foreground">
            {t('admin.users.displayNameLabel')}
          </label>
          <input
            id="new-user-name"
            name="displayName"
            type="text"
            autoComplete="off"
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder={t('admin.users.displayNamePlaceholder')}
            disabled={createMutation.isPending}
            className="min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted focus:border-primary disabled:opacity-60"
          />
        </div>

        <div>
          <label htmlFor="new-user-password" className="mb-1.5 block text-sm font-medium text-foreground">
            {t('admin.users.passwordLabel')}
          </label>
          <input
            id="new-user-password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={t('admin.users.passwordPlaceholder')}
            disabled={createMutation.isPending}
            className="min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted focus:border-primary disabled:opacity-60"
          />
          <p className="mt-1.5 text-xs text-muted">
            {t('admin.users.passwordHint', { min: MIN_PASSWORD_LENGTH })}
          </p>
        </div>

        {error && (
          <p role="alert" className="text-sm text-danger sm:col-span-3">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="text-sm text-primary sm:col-span-3">
            {success}
          </p>
        )}

        <div className="sm:col-span-3">
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? t('admin.users.creating') : t('admin.users.create')}
          </Button>
        </div>
      </form>
    </section>
  );
}

function UserRow({ user, language }: { user: AdminUser; language: Language }) {
  const { t } = useTranslation();
  const updateMutation = useUpdateAdminUserMutation();
  const deleteMutation = useDeleteAdminUserMutation();
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState(user.email);
  const [displayName, setDisplayName] = useState(user.displayName);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const isLocal = user.provider === 'local';

  function startEditing() {
    setEmail(user.email);
    setDisplayName(user.displayName);
    setPassword('');
    setError(null);
    setEditing(true);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    const trimmedName = displayName.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError(t('admin.users.invalidEmail'));
      return;
    }
    if (!trimmedName) {
      setError(t('admin.users.displayNameRequired'));
      return;
    }
    if (password && password.length < MIN_PASSWORD_LENGTH) {
      setError(t('admin.users.passwordTooShort', { min: MIN_PASSWORD_LENGTH }));
      return;
    }

    const changes: { email?: string; password?: string; displayName?: string } = {};
    if (trimmedEmail !== user.email) changes.email = trimmedEmail;
    if (trimmedName !== user.displayName) changes.displayName = trimmedName;
    if (password) changes.password = password;

    if (Object.keys(changes).length === 0) {
      setEditing(false);
      return;
    }

    try {
      await updateMutation.mutateAsync({ userId: user.id, changes });
      setPassword('');
      setEditing(false);
    } catch (mutationError) {
      setError(
        mutationError instanceof Error ? mutationError.message : t('admin.users.updateFailed'),
      );
    }
  }

  async function handleRemove() {
    if (!window.confirm(t('admin.users.removeConfirm', { email: user.email }))) return;
    setError(null);
    try {
      await deleteMutation.mutateAsync(user.id);
    } catch (mutationError) {
      setError(
        mutationError instanceof Error ? mutationError.message : t('admin.users.removeFailed'),
      );
    }
  }

  if (editing) {
    return (
      <tr className="border-t border-border align-top">
        <td colSpan={5} className="px-4 py-4">
          <form onSubmit={(event) => void handleSave(event)} noValidate className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor={`user-email-${user.id}`} className="mb-1 block text-xs font-medium text-muted">
                {t('admin.users.emailLabel')}
              </label>
              <input
                id={`user-email-${user.id}`}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={updateMutation.isPending}
                className="min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground focus:border-primary disabled:opacity-60"
              />
            </div>
            <div>
              <label htmlFor={`user-name-${user.id}`} className="mb-1 block text-xs font-medium text-muted">
                {t('admin.users.displayNameLabel')}
              </label>
              <input
                id={`user-name-${user.id}`}
                type="text"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                disabled={updateMutation.isPending}
                className="min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground focus:border-primary disabled:opacity-60"
              />
            </div>
            <div>
              {isLocal ? (
                <>
                  <label htmlFor={`user-password-${user.id}`} className="mb-1 block text-xs font-medium text-muted">
                    {t('admin.users.newPasswordLabel')}
                  </label>
                  <input
                    id={`user-password-${user.id}`}
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={t('admin.users.newPasswordPlaceholder')}
                    disabled={updateMutation.isPending}
                    className="min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted focus:border-primary disabled:opacity-60"
                  />
                </>
              ) : (
                <p className="rounded-xl border border-border bg-accent/40 px-3.5 py-3 text-xs text-muted">
                  {t('admin.users.oauthPasswordNote', { provider: formatProvider(user.provider) })}
                </p>
              )}
            </div>
            {error && (
              <p role="alert" className="text-sm text-danger sm:col-span-3">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-2 sm:col-span-3">
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? t('admin.users.saving') : t('admin.users.save')}
              </Button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                disabled={updateMutation.isPending}
                className="min-h-11 rounded-xl border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:bg-accent disabled:opacity-60"
              >
                {t('admin.users.cancel')}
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
        <p className="truncate text-sm font-medium text-foreground">{user.email}</p>
      </td>
      <td className="px-4 py-3">
        <p className="truncate text-sm text-foreground">{user.displayName}</p>
      </td>
      <td className="px-4 py-3">
        <span className="inline-flex rounded-full border border-border px-2.5 py-0.5 text-xs font-semibold text-muted">
          {formatProvider(user.provider)}
        </span>
      </td>
      <td className="px-4 py-3 text-sm text-muted">
        {formatCreatedAt(user.createdAt, language)}
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={startEditing}
            aria-label={t('admin.users.editAria', { email: user.email })}
            className="min-h-9 rounded-lg border border-border bg-surface px-3 py-1 text-xs font-semibold text-foreground hover:bg-accent"
          >
            {t('admin.users.edit')}
          </button>
          <button
            type="button"
            onClick={() => void handleRemove()}
            disabled={deleteMutation.isPending}
            aria-label={t('admin.users.removeAria', { email: user.email })}
            className="min-h-9 rounded-lg border border-danger/30 bg-surface px-3 py-1 text-xs font-semibold text-danger hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t('admin.users.remove')}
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

export function AdminUsersPage() {
  const { t, language } = useTranslation();
  const [sort, setSort] = useState<AdminUsersQuery>({ sort: 'id', order: 'asc' });
  const [search, setSearch] = useState('');
  const [provider, setProvider] = useState<AdminUserProviderFilter>('all');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<number>(10);
  const trimmedSearch = search.trim();
  const usersQuery = useAdminUsersQuery({ ...sort, q: trimmedSearch, provider, page, perPage });
  const totalPages = usersQuery.data?.totalPages ?? 0;

  useEffect(() => {
    if (totalPages > 0 && page > totalPages) setPage(totalPages);
  }, [totalPages, page]);

  const providerFilters: { value: AdminUserProviderFilter; label: string }[] = [
    { value: 'all', label: t('admin.users.filterAll') },
    { value: 'local', label: t('admin.users.filterLocal') },
    { value: 'google', label: t('admin.users.filterGoogle') },
    { value: 'github', label: t('admin.users.filterGithub') },
  ];

  function handleSort(field: AdminUserSortField) {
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
          {t('admin.users.kicker')}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-forest">
          {t('admin.users.title')}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">{t('admin.users.description')}</p>
      </header>

      <CreateUserForm />

      <section className="rounded-2xl border border-border bg-surface" aria-label={t('admin.users.listAria')}>
        <div className="flex flex-col gap-4 border-b border-border p-4 sm:p-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="w-full lg:max-w-sm">
            <label htmlFor="admin-users-search" className="mb-1.5 block text-sm font-medium text-foreground">
              {t('admin.users.searchLabel')}
            </label>
            <input
              id="admin-users-search"
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder={t('admin.users.searchPlaceholder')}
              className="min-h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-foreground placeholder:text-muted focus:border-primary"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div role="group" aria-label={t('admin.users.filterAria')} className="flex flex-wrap gap-2">
              {providerFilters.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={provider === option.value}
                  onClick={() => {
                    setProvider(option.value);
                    setPage(1);
                  }}
                  className={`min-h-11 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                    provider === option.value
                      ? 'border-forest bg-forest text-on-forest'
                      : 'border-border bg-surface text-foreground hover:border-primary hover:bg-accent'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

          </div>
        </div>

        {usersQuery.isPending && (
          <p className="px-5 py-8 text-sm text-muted">{t('admin.users.loading')}</p>
        )}

        {usersQuery.isError && (
          <div role="alert" className="space-y-3 px-5 py-8">
            <p className="text-sm font-medium text-danger">{t('admin.users.loadError')}</p>
            <p className="text-sm text-muted">
              {usersQuery.error instanceof Error
                ? usersQuery.error.message
                : t('admin.users.pleaseTryAgain')}
            </p>
            <button
              type="button"
              onClick={() => void usersQuery.refetch()}
              className="min-h-10 rounded-lg border border-border bg-surface px-3.5 py-1.5 text-sm font-semibold text-foreground hover:bg-accent"
            >
              {t('admin.users.tryAgain')}
            </button>
          </div>
        )}

        {usersQuery.data && usersQuery.data.users.length === 0 && (
          <p className="px-5 py-8 text-sm text-muted">
            {trimmedSearch ? t('admin.users.emptySearch') : t('admin.users.empty')}
          </p>
        )}

        {usersQuery.data && usersQuery.data.users.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] border-collapse text-left">
              <caption className="sr-only">{t('admin.users.listAria')}</caption>
              <thead>
                <tr className="bg-accent/40 text-xs font-semibold uppercase tracking-wide text-muted">
                  <SortableHeader
                    field="email"
                    label={t('admin.users.tableEmail')}
                    sort={sort}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="display_name"
                    label={t('admin.users.tableName')}
                    sort={sort}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="provider"
                    label={t('admin.users.tableProvider')}
                    sort={sort}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="created_at"
                    label={t('admin.users.tableCreated')}
                    sort={sort}
                    onSort={handleSort}
                  />
                  <th scope="col" className="px-4 py-3 text-right">{t('admin.users.tableActions')}</th>
                </tr>
              </thead>
              <tbody>
                {usersQuery.data.users.map((user) => (
                  <UserRow key={user.id} user={user} language={language} />
                ))}
              </tbody>
            </table>
          </div>
        )}

        {usersQuery.data && usersQuery.data.users.length > 0 && (
          <AdminListFooter
            id="admin-users-per-page"
            perPage={perPage}
            onPerPageChange={handlePerPageChange}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            labels={{
              perPage: t('admin.users.perPage'),
              pagination: t('admin.users.pagination'),
              previous: t('admin.users.previous'),
              next: t('admin.users.next'),
              pageNumber: t('admin.users.pageNumber'),
            }}
          />
        )}
      </section>
    </div>
  );
}
