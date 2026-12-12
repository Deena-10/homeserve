import { apiClient } from './api';
import type {
  Address,
  AddressPayload,
  UpdateProfilePayload,
  UserProfile,
} from '../types/user';

export async function fetchMyProfile(): Promise<UserProfile> {
  const response = await apiClient.get<UserProfile>('/api/users/me');
  return response.data;
}

export async function updateMyProfile(
  payload: UpdateProfilePayload,
): Promise<UserProfile> {
  const response = await apiClient.put<UserProfile>('/api/users/me', payload);
  return response.data;
}

export async function fetchMyAddresses(): Promise<Address[]> {
  const response = await apiClient.get<Address[]>('/api/users/me/addresses');
  return response.data;
}

export async function createAddress(payload: AddressPayload): Promise<Address> {
  const response = await apiClient.post<Address>(
    '/api/users/me/addresses',
    payload,
  );
  return response.data;
}

export async function updateAddress(
  id: string,
  payload: AddressPayload,
): Promise<Address> {
  const response = await apiClient.put<Address>(
    `/api/users/me/addresses/${id}`,
    payload,
  );
  return response.data;
}

export async function deleteAddress(id: string): Promise<void> {
  await apiClient.delete(`/api/users/me/addresses/${id}`);
}
