import axios from 'axios';
import { apiClient } from './api';
import type {
  AuthResponse,
  LoginPayload,
  RegisterPayload,
} from '../types/auth';

interface FieldErrorItem {
  field: string;
  message: string;
}

interface ApiErrorPayload {
  message?: string;
  fieldErrors?: FieldErrorItem[] | Record<string, string>;
}

export async function login(payload: LoginPayload): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>(
    '/api/auth/login',
    payload,
  );
  return response.data;
}

export async function registerCustomer(
  payload: Omit<RegisterPayload, 'role'>,
): Promise<AuthResponse> {
  const response = await apiClient.post<AuthResponse>('/api/auth/register', {
    ...payload,
    role: 'CUSTOMER',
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

export async function changePassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  await apiClient.post('/api/auth/change-password', payload);
}

export function extractApiErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (!axios.isAxiosError<ApiErrorPayload>(error)) {
    return fallback;
  }
  if (error.response?.status === 429) {
    const retryAfter = error.response.headers?.['retry-after'] as
      string | undefined;
    if (error.response.data?.message) {
      return error.response.data.message;
    }
    return retryAfter
      ? `Too many attempts. Please wait ${retryAfter} seconds and try again.`
      : 'Too many attempts. Please wait a moment and try again.';
  }
  const data = error.response?.data;
  if (!data) {
    return fallback;
  }
  if (Array.isArray(data.fieldErrors) && data.fieldErrors.length > 0) {
    const first = data.fieldErrors[0];
    return `${first.field}: ${first.message}`;
  }
  if (data.fieldErrors && !Array.isArray(data.fieldErrors)) {
    const firstEntry = Object.entries(data.fieldErrors)[0];
    if (firstEntry) {
      return `${firstEntry[0]}: ${firstEntry[1]}`;
    }
  }
  return data.message || fallback;
}
