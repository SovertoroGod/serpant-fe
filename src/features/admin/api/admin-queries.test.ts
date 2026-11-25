import { QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSessionStore } from '@/features/auth/model/session-store';
import { useAdminSessionStore } from '../model/admin-session-store';
import { AdminError, type AdminSession } from '../model/admin-types';
import { adminClient } from './admin-client';
import { establishAdminSession } from './admin-queries';

const sampleSession: AdminSession = {
  token: 'admin-tok-1',
  expiresAt: 1_900_000_000,
  admin: { id: 1, email: 'admin@example.com', role: 'admin' },
};

describe('establishAdminSession', () => {
  beforeEach(() => {
    useAdminSessionStore.getState().clearSession();
    useSessionStore.getState().clearSession();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('marks admin authenticated only after /admin/auth/me succeeds and leaves user session untouched', async () => {
    useSessionStore.setState({
      status: 'authenticated',
      token: 'ordinary-user-token',
      userId: 42,
      email: 'user@example.com',
      expiresAt: 1_900_000_000,
      verificationError: null,
    });

    vi.spyOn(adminClient, 'getMe').mockResolvedValueOnce({
      id: 1,
      email: 'admin@example.com',
      role: 'admin',
    });

    const queryClient = new QueryClient();
    const identity = await establishAdminSession(queryClient, sampleSession);

    expect(identity.role).toBe('admin');
    expect(useAdminSessionStore.getState().status).toBe('authenticated');
    expect(useAdminSessionStore.getState().token).toBe('admin-tok-1');
    expect(useSessionStore.getState().token).toBe('ordinary-user-token');
  });

  it('clears admin session on 401/403 and keeps verification-error on network failure', async () => {
    const queryClient = new QueryClient();

    vi.spyOn(adminClient, 'getMe').mockRejectedValueOnce(
      new AdminError('forbidden', 'Inactive', 403),
    );
    await expect(establishAdminSession(queryClient, sampleSession)).rejects.toThrow('Inactive');
    expect(useAdminSessionStore.getState().status).toBe('unauthenticated');
    expect(useAdminSessionStore.getState().token).toBeNull();

    vi.spyOn(adminClient, 'getMe').mockRejectedValueOnce(
      new AdminError('network_error', 'Offline'),
    );
    await expect(establishAdminSession(queryClient, sampleSession)).rejects.toThrow('Offline');
    expect(useAdminSessionStore.getState().status).toBe('verification-error');
    expect(useAdminSessionStore.getState().token).toBe('admin-tok-1');
  });
});
