export interface PublicProviderService {
  serviceId: string;
  customPrice: number | null;
}

export interface PublicProviderSummary {
  id: string;
  displayName: string;
  bio: string | null;
  experienceYears: number;
  city: string;
  serviceRadiusKm: number;
  ratingAvg: number;
  ratingCount: number;
  online: boolean;
  services: PublicProviderService[];
}
