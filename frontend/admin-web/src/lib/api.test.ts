import axios, {
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_STORAGE_KEY, useAuthStore } from '../store/authStore';
import {
  apiClient,
  registerSessionExpiredHandler,
  SESSION_EXPIRED_MESSAGE,
  TRANSIENT_REFRESH_ERROR_MESSAGE,
} from './api';

const sampleUser = {
  id: 'a-1',
  name: 'Admin',
  email: 'admin@homeserve.local',
  phone: '9000000000',
  role: 'ADMIN' as const,
  status: 'ACTIVE' as const,
  emailVerified: true,
  createdAt: '2026-01-01T00:00:00Z',
};

function makeAxiosError(
  status: number | undefined,
  config: InternalAxiosRequestConfig,
) {
  return Object.assign(new Error(`HTTP ${status ?? 'NETWORK'}`), {
    isAxiosError: true,
    config,
    response:
      status == null
        ? undefined
        : ({
            status,
            data: {},
            headers: {},
            statusText: String(status),
            config,
          } as AxiosResponse),
  });
}

describe('admin apiClient session refresh', () => {
  const originalAdapter = apiClient.defaults.adapter;

  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    registerSessionExpiredHandler(null);
    useAuthStore.setState({
      accessToken: 'expired-access-1',
      refreshToken: 'refresh-1',
      user: sampleUser,
      sessionMessage: null,
      transientAuthError: null,
    });
  });

  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;
    registerSessionExpiredHandler(null);
  });

  it('deduplicates concurrent 401s into one refresh and persists rotated tokens before retry', async () => {
    const storageObservedOnRetry: string[] = [];

    apiClient.defaults.adapter = async (config) => {
      const authHeader =
        typeof config.headers.get === 'function'
          ? config.headers.get('Authorization')
          : config.headers.Authorization;
      if (authHeader === 'Bearer expired-access-1') {
        throw makeAxiosError(401, config);
      }
      const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
      const parsed = raw
        ? (JSON.parse(raw) as { state?: { refreshToken?: string } })
        : null;
      storageObservedOnRetry.push(parsed?.state?.refreshToken ?? 'missing');
      return {
        data: { ok: true, token: authHeader },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };

    const refreshSpy = vi.spyOn(axios, 'post').mockImplementation(async () => {
      await Promise.resolve();
      return {
        data: {
          accessToken: 'fresh-access-2',
          refreshToken: 'refresh-2',
          tokenType: 'Bearer',
          expiresIn: 900,
          user: sampleUser,
        },
        status: 200,
        statusText: 'OK',
        headers: {},
        config: {} as InternalAxiosRequestConfig,
      };
    });

    const [res1, res2] = await Promise.all([
      apiClient.get('/api/admin/providers'),
      apiClient.get('/api/admin/catalog/categories'),
    ]);

    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect(storageObservedOnRetry).toEqual(['refresh-2', 'refresh-2']);
    expect(res1.data.token).toBe('Bearer fresh-access-2');
    expect(res2.data.token).toBe('Bearer fresh-access-2');
    expect(useAuthStore.getState().refreshToken).toBe('refresh-2');
  });

  it('clears auth state and redirects to /login when refresh is rejected with 401', async () => {
    const redirectSpy = vi.fn();
    registerSessionExpiredHandler(redirectSpy);

    apiClient.defaults.adapter = async (config) => {
      throw makeAxiosError(401, config);
    };
    vi.spyOn(axios, 'post').mockRejectedValue(
      makeAxiosError(401, {} as InternalAxiosRequestConfig),
    );

    await expect(apiClient.get('/api/admin/providers')).rejects.toBeDefined();

    const state = useAuthStore.getState();
    expect(state.accessToken).toBeNull();
    expect(state.refreshToken).toBeNull();
    expect(state.user).toBeNull();
    expect(state.sessionMessage).toBe(SESSION_EXPIRED_MESSAGE);
    expect(redirectSpy).toHaveBeenCalledTimes(1);
  });

  it('keeps auth state and sets retry banner on network or 5xx refresh failure', async () => {
    const redirectSpy = vi.fn();
    registerSessionExpiredHandler(redirectSpy);

    apiClient.defaults.adapter = async (config) => {
      throw makeAxiosError(401, config);
    };
    vi.spyOn(axios, 'post').mockRejectedValue(
      makeAxiosError(undefined, {} as InternalAxiosRequestConfig),
    );

    await expect(apiClient.get('/api/admin/providers')).rejects.toBeDefined();

    const state = useAuthStore.getState();
    expect(state.accessToken).toBe('expired-access-1');
    expect(state.refreshToken).toBe('refresh-1');
    expect(state.user?.email).toBe('admin@homeserve.local');
    expect(state.transientAuthError).toBe(TRANSIENT_REFRESH_ERROR_MESSAGE);
    expect(redirectSpy).not.toHaveBeenCalled();
  });
});
