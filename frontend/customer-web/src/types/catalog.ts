export type PricingType = 'FIXED' | 'HOURLY' | 'PER_SQFT' | 'QUOTE';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  iconUrl: string | null;
  active: boolean;
  createdAt: string;
}

export interface ServiceItem {
  id: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  name: string;
  description: string | null;
  pricingType: PricingType;
  basePrice: number;
  unit: string | null;
  durationMinutes: number | null;
  active: boolean;
  createdAt: string;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
