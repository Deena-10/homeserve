import axios from 'axios';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080',
  timeout: 10000,
});

export interface HealthResponse {
  status: string;
}

export async function fetchGatewayHealth(): Promise<HealthResponse> {
  const response = await apiClient.get<HealthResponse>('/actuator/health');
  return response.data;
}
