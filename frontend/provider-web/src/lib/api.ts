import axios, { type InternalAxiosRequestConfig } from 'axios';
import {
  isAccessTokenExpired,
  readPersistedAuthFromStorage,
  useAuthStore,
} from '../store/authStore';
import type { AuthResponse } from '../types/auth';

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:8080';

export const SESSION_EXPIRED_MESSAGE =
  'Your session expired. Please sign in again.';
export const TRANSIENT_REFRESH_ERROR_MESSAGE =
  'Unable to verify your session due to a connection or server issue. Please retry.';

const REFRESH_LOCK_NAME = 'homeserve-provider-refresh';

export const apiClient = axios.create({
  baseURL,
  timeout: 10000,
});

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let refreshPromise: Promise<string> | null = null;
let sessionExpiredHandler: (() => void) | null = null;

export function registerSessionExpiredHandler(handler: (() => void) | null) {
  sessionExpiredHandler = handler;
}

function redirectToLogin() {
  if (sessionExpiredHandler) {
    sessionExpiredHandler();
    return;
  }
  if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
    window.location.assign('/login');
  }
}

async function withCrossTabLock<T>(task: () => Promise<T>): Promise<T> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.locks &&
    typeof navigator.locks.request === 'function'
  ) {
    return navigator.locks.request(REFRESH_LOCK_NAME, task);
  }
  return task();
}

function extractBearerToken(config: InternalAxiosRequestConfig): string | null {
  const headers = config.headers;
  if (!headers) {
    return null;
  }
  const raw =
    typeof headers.get === 'function'
      ? headers.get('Authorization')
      : (headers as Record<string, unknown>).Authorization;
  if (typeof raw !== 'string') {
    return null;
  }
  return raw.startsWith('Bearer ') ? raw.slice(7) : raw;
}

function setBearerToken(config: InternalAxiosRequestConfig, token: string) {
  if (typeof config.headers.set === 'function') {
    config.headers.set('Authorization', `Bearer ${token}`);
  } else {
    config.headers.Authorization = `Bearer ${token}`;
  }
}

async function performRefresh(failedAccessToken?: string): Promise<string> {
  return withCrossTabLock(async () => {
    const persisted = readPersistedAuthFromStorage();
    if (
      persisted &&
      failedAccessToken &&
      persisted.accessToken &&
      persisted.accessToken !== failedAccessToken &&
      !isAccessTokenExpired(persisted.accessToken)
    ) {
      useAuthStore.setState({
        accessToken: persisted.accessToken,
        refreshToken: persisted.refreshToken,
        user: persisted.user,
        transientAuthError: null,
      });
      return persisted.accessToken;
    }

    const state = useAuthStore.getState();
    const activeRefreshToken = persisted?.refreshToken ?? state.refreshToken;
    if (!activeRefreshToken) {
      state.clearSession(SESSION_EXPIRED_MESSAGE);
      redirectToLogin();
      throw new Error('No refresh token available');
    }

    try {
      const response = await axios.post<AuthResponse>(
        `${baseURL}/api/auth/refresh`,
        { refreshToken: activeRefreshToken },
        { timeout: 10000 },
      );
      useAuthStore.getState().setSession(response.data);
      return response.data.accessToken;
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      if (status === 401 || status === 403) {
        useAuthStore.getState().clearSession(SESSION_EXPIRED_MESSAGE);
        redirectToLogin();
      } else {
        useAuthStore
          .getState()
          .setTransientAuthError(TRANSIENT_REFRESH_ERROR_MESSAGE);
      }
      throw err;
    }
  });
}

export async function refreshAccessToken(
  failedAccessToken?: string,
): Promise<string> {
  const currentToken = useAuthStore.getState().accessToken;
  if (
    failedAccessToken &&
    currentToken &&
    currentToken !== failedAccessToken &&
    !isAccessTokenExpired(currentToken)
  ) {
    return currentToken;
  }

  if (!refreshPromise) {
    refreshPromise = performRefresh(failedAccessToken).finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export async function ensureActiveSession(): Promise<boolean> {
  const { accessToken, refreshToken, user, clearSession } =
    useAuthStore.getState();
  if (!user && !accessToken && !refreshToken) {
    return true;
  }
  if (!user || !accessToken || !refreshToken) {
    clearSession(SESSION_EXPIRED_MESSAGE);
    redirectToLogin();
    return false;
  }
  if (!isAccessTokenExpired(accessToken)) {
    return true;
  }
  try {
    await refreshAccessToken(accessToken);
    return true;
  } catch {
    return false;
  }
}

apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    setBearerToken(config, token);
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (!axios.isAxiosError(error) || !error.config) {
      return Promise.reject(error);
    }

    const originalRequest = error.config as RetryableConfig;
    const status = error.response?.status;
    const url = originalRequest.url ?? '';
    const isAuthEndpoint =
      url.includes('/api/auth/login') ||
      url.includes('/api/auth/register') ||
      url.includes('/api/auth/refresh');

    if (status !== 401 || originalRequest._retry || isAuthEndpoint) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;
    const failedAccessToken = extractBearerToken(originalRequest) ?? undefined;

    try {
      const newAccessToken = await refreshAccessToken(failedAccessToken);
      setBearerToken(originalRequest, newAccessToken);
      return await apiClient(originalRequest);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  },
);

export interface HealthResponse {
  status: string;
}

export async function fetchGatewayHealth(): Promise<HealthResponse> {
  const response = await apiClient.get<HealthResponse>('/actuator/health');
  return response.data;
}
