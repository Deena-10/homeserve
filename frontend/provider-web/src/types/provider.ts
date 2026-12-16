export type VerificationStatus =
  'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export type DocumentType =
  'ID_PROOF' | 'ADDRESS_PROOF' | 'CERTIFICATE' | 'PHOTO';

export type DocumentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface UserAccountProfile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  photoUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderServiceInput {
  serviceId: string;
  customPrice: number | null;
}

export interface ProviderServiceItem {
  serviceId: string;
  serviceName: string;
  categoryName: string | null;
  customPrice: number | null;
}

export interface ProviderDocument {
  id: string;
  docType: DocumentType;
  originalName: string;
  contentType: string;
  sizeBytes: number;
  status: DocumentStatus;
  remarks: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface ProviderAvailabilitySlot {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface ProviderProfile {
  id: string;
  displayName: string;
  bio: string | null;
  experienceYears: number;
  city: string;
  serviceRadiusKm: number;
  latitude: number | null;
  longitude: number | null;
  verificationStatus: VerificationStatus;
  reviewRemarks: string | null;
  latestRejectionRemarks: string | null;
  canResubmit: boolean;
  reviewedAt: string | null;
  ratingAvg: number;
  ratingCount: number;
  online: boolean;
  services: ProviderServiceItem[];
  documents: ProviderDocument[];
  availability: ProviderAvailabilitySlot[];
  createdAt: string;
  updatedAt: string;
}

export interface ProviderProfilePayload {
  displayName: string;
  bio: string | null;
  experienceYears: number;
  city: string;
  serviceRadiusKm: number;
  latitude: number | null;
  longitude: number | null;
}

export interface CatalogServiceOption {
  id: string;
  categoryName: string;
  name: string;
  pricingType: string;
  basePrice: number;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
