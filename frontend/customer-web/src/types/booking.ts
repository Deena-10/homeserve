export type BookingStatus =
  | 'REQUESTED'
  | 'ACCEPTED'
  | 'PROVIDER_ON_THE_WAY'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';

export interface AddressSnapshot {
  id: string;
  label: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
}

export interface BookingImageDto {
  id: string;
  bookingId: string;
  originalName: string;
  contentType: string;
  sizeBytes: number;
  uploadedBy: string;
  createdAt: string;
}

export interface BookingStatusHistoryDto {
  id: string;
  fromStatus: BookingStatus | null;
  toStatus: BookingStatus;
  changedBy: string;
  note: string | null;
  changedAt: string;
}

export interface BookingSummary {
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

export interface BookingDetail extends BookingSummary {
  customerPhone: string | null;
  addressSnapshot: AddressSnapshot;
  problemDescription: string;
  cancelReason: string | null;
  completionOtp: string | null;
  images: BookingImageDto[];
  history: BookingStatusHistoryDto[];
}

export interface CreateBookingPayload {
  serviceId: string;
  scheduledStart: string;
  addressId: string;
  description: string;
}

export interface InvoiceLineItem {
  serviceName: string;
  priceType: string;
  amount: number;
}

export interface InvoiceDto {
  id: string;
  bookingId: string;
  invoiceNumber: string;
  issuedAt: string;
  customerId: string;
  customerName: string;
  providerId: string;
  providerName: string;
  lineItems: InvoiceLineItem[];
  subtotal: number;
  taxPercent: number;
  taxAmount: number;
  totalAmount: number;
  paymentNote: string;
}

export interface ReviewDto {
  id: string;
  bookingId: string;
  customerId: string;
  customerName: string;
  providerId: string;
  serviceName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}
