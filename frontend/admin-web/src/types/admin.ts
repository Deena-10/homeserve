import type { AccountStatus, Role } from './auth';

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  status: AccountStatus;
  statusReason: string | null;
  emailVerified: boolean;
  createdAt: string;
}

export interface AdminAuthStats {
  totalUsers: number;
  byRole: Record<string, number>;
  byStatus: Record<string, number>;
}

export interface AdminProviderStats {
  totalProviders: number;
  byVerificationStatus: Record<string, number>;
  onlineCount: number;
}

export type BookingStatus =
  | 'REQUESTED'
  | 'ACCEPTED'
  | 'PROVIDER_ON_THE_WAY'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';

export interface DailyBookingStat {
  date: string;
  totalCount: number;
  completedCount: number;
  cancelledCount: number;
}

export interface TopServiceStat {
  serviceId: string;
  serviceName: string;
  categoryName: string;
  completedCount: number;
  revenue: number;
}

export interface AdminBookingStats {
  from: string;
  to: string;
  totalBookings: number;
  completedCount: number;
  cancelledCount: number;
  cancellationRate: number;
  totalRevenue: number;
  countsByStatus: Record<string, number>;
  topServices: TopServiceStat[];
  bookingsPerDay: DailyBookingStat[];
}

export interface AdminBookingSummary {
  id: string;
  customerId: string;
  customerName: string;
  providerId: string | null;
  providerName: string | null;
  serviceId: string;
  serviceName: string;
  categoryName: string;
  priceType: string;
  estimatedPrice: number;
  finalPrice: number | null;
  scheduledStart: string;
  scheduledEnd: string;
  city: string;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BookingStatusHistoryItem {
  id: string;
  fromStatus: BookingStatus | null;
  toStatus: BookingStatus;
  changedBy: string;
  note: string | null;
  changedAt: string;
}

export interface BookingImageItem {
  id: string;
  originalName: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface AddressSnapshot {
  id: string;
  label: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
}

export interface AdminBookingInvoice {
  id: string;
  invoiceNumber: string;
  totalAmount: number;
  paymentNote: string;
  issuedAt: string;
}

export interface AdminBookingReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface AdminBookingDetail {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string | null;
  providerId: string | null;
  providerUserId: string | null;
  providerName: string | null;
  serviceId: string;
  serviceName: string;
  categoryName: string;
  priceType: string;
  estimatedPrice: number;
  finalPrice: number | null;
  scheduledStart: string;
  scheduledEnd: string;
  city: string;
  addressSnapshot: AddressSnapshot;
  problemDescription: string;
  status: BookingStatus;
  cancelReason: string | null;
  images: BookingImageItem[];
  history: BookingStatusHistoryItem[];
  invoice: AdminBookingInvoice | null;
  review: AdminBookingReview | null;
  createdAt: string;
  updatedAt: string;
}
