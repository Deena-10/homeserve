export type VerificationStatus =
  'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export type DocumentType =
  'ID_PROOF' | 'ADDRESS_PROOF' | 'CERTIFICATE' | 'PHOTO';

export type DocumentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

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

export interface ProviderVerificationEvent {
  id: string;
  fromStatus: VerificationStatus | null;
  toStatus: VerificationStatus;
  actorId: string;
  remarks: string | null;
  createdAt: string;
}

export interface AdminProviderSummary {
  id: string;
  displayName: string;
  city: string;
  experienceYears: number;
  verificationStatus: VerificationStatus;
  resubmitted: boolean;
  online: boolean;
  ratingAvg: number;
  ratingCount: number;
  services: ProviderServiceItem[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminProviderDetail {
  id: string;
  userId: string;
  displayName: string;
  bio: string | null;
  experienceYears: number;
  city: string;
  serviceRadiusKm: number;
  verificationStatus: VerificationStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewRemarks: string | null;
  ratingAvg: number;
  ratingCount: number;
  online: boolean;
  services: ProviderServiceItem[];
  documents: ProviderDocument[];
  availability: ProviderAvailabilitySlot[];
  verificationHistory: ProviderVerificationEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface VerifyProviderPayload {
  status: 'APPROVED' | 'REJECTED' | 'SUSPENDED';
  remarks: string | null;
}
