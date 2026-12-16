import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuthResponse, AuthUser } from '../types/auth';

export const AUTH_STORAGE_KEY = 'homeserve-provider-auth';

export function isAccessTokenExpired(
  token: string | null,
  skewSeconds = 5,
): boolean {
  if (!token || token.trim().length === 0) {
    return true;
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    return false;
  }
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const payload = JSON.parse(atob(padded)) as { exp?: unknown };
    if (typeof payload.exp !== 'number') {
      return false;
    }
    return Date.now() >= (payload.exp - skewSeconds) * 1000;
  } catch {
    return true;
  }
}

export function readPersistedAuthFromStorage(): {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
} | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as {
      state?: {
        accessToken?: string | null;
        refreshToken?: string | null;
        user?: AuthUser | null;
      };
    };
    const state = parsed?.state;
    if (!state?.accessToken || !state?.refreshToken || !state?.user) {
      return null;
    }
    return {
      accessToken: state.accessToken,
      refreshToken: state.refreshToken,
      user: state.user,
    };
  } catch {
    return null;
  }
}

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;
  sessionMessage: string | null;
  transientAuthError: string | null;
  setSession: (response: AuthResponse) => void;
  clearSession: (sessionMessage?: string | null) => void;
  clearSessionMessage: () => void;
  setTransientAuthError: (message: string | null) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      sessionMessage: null,
      transientAuthError: null,
      setSession: (response) =>
        set({
          accessToken: response.accessToken,
          refreshToken: response.refreshToken,
          user: response.user,
          sessionMessage: null,
          transientAuthError: null,
        }),
      clearSession: (sessionMessage = null) =>
        set({
          accessToken: null,
          refreshToken: null,
          user: null,
          transientAuthError: null,
          sessionMessage,
        }),
      clearSessionMessage: () => set({ sessionMessage: null }),
      setTransientAuthError: (transientAuthError) =>
        set({ transientAuthError }),
    }),
    {
      name: AUTH_STORAGE_KEY,
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        user: state.user,
      }),
      onRehydrateStorage: () => (state) => {
        if (
          state &&
          (!state.accessToken || !state.refreshToken || !state.user)
        ) {
          state.clearSession();
        }
      },
    },
  ),
);

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== AUTH_STORAGE_KEY) {
      return;
    }
    const synced = readPersistedAuthFromStorage();
    if (synced) {
      useAuthStore.setState({
        accessToken: synced.accessToken,
        refreshToken: synced.refreshToken,
        user: synced.user,
        transientAuthError: null,
      });
    } else {
      useAuthStore.setState({
        accessToken: null,
        refreshToken: null,
        user: null,
        transientAuthError: null,
      });
    }
  });
}
