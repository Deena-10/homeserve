import type { BookingStatus } from '../types/booking';
import type { ServiceItem } from '../types/catalog';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const dateTimeIstFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  dateStyle: 'medium',
  timeStyle: 'short',
});

const dateIstFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  dateStyle: 'medium',
});

const timeIstFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  timeStyle: 'short',
});

export function formatInr(amount: number): string {
  return inrFormatter.format(Number.isFinite(amount) ? amount : 0);
}

export function formatServicePriceLabel(service: ServiceItem): string {
  if (service.pricingType === 'QUOTE') {
    return 'Quote on inspection';
  }
  const base = formatInr(Number(service.basePrice));
  return service.unit ? `${base} / ${service.unit}` : base;
}

export function formatDateTimeIst(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return `${dateTimeIstFormatter.format(date)} IST`;
}

export function formatDateIst(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return dateIstFormatter.format(date);
}

export function formatTimeIst(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return timeIstFormatter.format(date);
}

export function formatPricingTypeLabel(pricingType: string): string {
  switch (pricingType) {
    case 'FIXED':
      return 'Fixed rate';
    case 'HOURLY':
      return 'Hourly rate';
    case 'PER_SQFT':
      return 'Per sq. ft.';
    case 'QUOTE':
      return 'Custom quote';
    default:
      return pricingType;
  }
}

export type BookingBadgeVariant =
  | 'default'
  | 'primary'
  | 'secondary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'outline';

export function getBookingStatusMeta(status: BookingStatus): {
  label: string;
  variant: BookingBadgeVariant;
} {
  switch (status) {
    case 'REQUESTED':
      return { label: 'Requested', variant: 'warning' };
    case 'ACCEPTED':
      return { label: 'Accepted', variant: 'info' };
    case 'PROVIDER_ON_THE_WAY':
      return { label: 'On the way', variant: 'primary' };
    case 'IN_PROGRESS':
      return { label: 'In progress', variant: 'primary' };
    case 'COMPLETED':
      return { label: 'Completed', variant: 'success' };
    case 'CANCELLED':
      return { label: 'Cancelled', variant: 'danger' };
    case 'EXPIRED':
      return { label: 'Expired', variant: 'outline' };
    default:
      return { label: status, variant: 'default' };
  }
}
