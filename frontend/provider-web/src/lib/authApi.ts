import axios from 'axios';
import { apiClient } from './api';
import type {
  AuthResponse,
  LoginPayload,
  RegisterPayload,
} from '../types/auth';

interface ApiErrorPayload {
  message?: string;
  fieldErrors?: Record<string, string>;
}

export async function login(payload: LoginPayload): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>(
    '/api/auth/login',
    payload,
  );
  return response.data;
}

export async function registerProvider(
  payload: Omit<RegisterPayload, 'role'>,
): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>('/api/auth/register', {
    ...payload,
    role: 'PROVIDER',
  });
  return response.data;
}

export async function logoutSession(
  refreshToken: string | null,
): Promise<void> {
  if (!refreshToken) {
    return;
  }
  await apiClient.post('/api/auth/logout', { refreshToken });
}

export function extractApiErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!axios.isAxiosError<ApiErrorPayload>(error)) {
    return fallback;
  }
  const data = error.response?.data;
  if (!data) {
    return fallback;
  }
  if (data.fieldErrors) {
    const firstEntry = Object.entries(data.fieldErrors)[0];
    if (firstEntry) {
      return `${firstEntry[0]}: ${firstEntry[1]}`;
    }
  }
  return data.message || fallback;
}
