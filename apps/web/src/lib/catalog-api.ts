import { apiFetch } from './api-client';

export type CatalogSort = 'newest' | 'price_asc' | 'price_desc' | 'freshness';

export interface PublicCity {
  id: string;
  name: string;
  nameBn: string;
  deliveryFee: string;
  isActive: boolean;
}

export interface PublicCategory {
  id: string;
  name: string;
  nameBn: string;
  slug: string;
  isActive: boolean;
}

export interface CatalogProduct {
  id: string;
  title: string;
  titleBn: string;
  description: string;
  descriptionBn: string;
  unitPrice: string;
  effectiveUnitPrice: string;
  discountPercent: number | null;
  discountEndsAt: string | null;
  isFeatured: boolean;
  unit: string;
  stockQuantity: string;
  grade: string;
  harvestDate: string;
  shelfLifeDays: number;
  expiresAt: string;
  category: {
    id: string;
    name: string;
    nameBn: string;
    slug: string;
  };
  farmer: {
    id: string;
    name: string;
    farmName: string | null;
    district: string | null;
  };
  cities: Array<{
    id: string;
    name: string;
    nameBn: string;
    deliveryFee: string;
  }>;
  images: Array<{
    id: string;
    url: string;
    sortOrder: number;
    isPrimary: boolean;
  }>;
  createdAt: string;
}

export interface CatalogReview {
  id: string;
  rating: number;
  comment: string | null;
  consumerName: string;
  createdAt: string;
}

export interface CatalogProductDetail extends CatalogProduct {
  rating: {
    average: number | null;
    count: number;
  };
  reviews: CatalogReview[];
}

export interface CatalogListResponse {
  items: CatalogProduct[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CatalogQueryInput {
  city?: string;
  category?: string;
  categories?: string[];
  minPrice?: number;
  maxPrice?: number;
  grade?: string;
  onSale?: boolean;
  harvestedWithinDays?: number;
  search?: string;
  sort?: CatalogSort;
  page?: number;
  limit?: number;
}

export async function fetchPublicCities(): Promise<PublicCity[]> {
  const data = await apiFetch<{ cities: PublicCity[] }>('/api/cities', {
    method: 'GET',
    skipAuthRefresh: true,
  });
  return data.cities;
}

export async function fetchPublicCategories(): Promise<PublicCategory[]> {
  const data = await apiFetch<{ categories: PublicCategory[] }>('/api/categories', {
    method: 'GET',
    skipAuthRefresh: true,
  });
  return data.categories;
}

export async function fetchCatalogProducts(query: CatalogQueryInput): Promise<CatalogListResponse> {
  const params = new URLSearchParams();
  if (query.city) params.set('city', query.city);
  if (query.categories && query.categories.length > 0) {
    params.set('category', query.categories.join(','));
  } else if (query.category) {
    params.set('category', query.category);
  }
  if (query.minPrice !== undefined) params.set('minPrice', String(query.minPrice));
  if (query.maxPrice !== undefined) params.set('maxPrice', String(query.maxPrice));
  if (query.grade) params.set('grade', query.grade);
  if (query.onSale) params.set('onSale', 'true');
  if (query.harvestedWithinDays !== undefined) {
    params.set('harvestedWithinDays', String(query.harvestedWithinDays));
  }
  if (query.search) params.set('search', query.search);
  if (query.sort) params.set('sort', query.sort);
  if (query.page && query.page > 1) params.set('page', String(query.page));
  if (query.limit) params.set('limit', String(query.limit));

  const qs = params.toString();
  return apiFetch<CatalogListResponse>(qs ? `/api/catalog?${qs}` : '/api/catalog', {
    method: 'GET',
    skipAuthRefresh: true,
  });
}

export async function refreshCatalogProducts(productIds: string[]): Promise<CatalogProduct[]> {
  if (productIds.length === 0) {
    return [];
  }
  const data = await apiFetch<{ items: CatalogProduct[] }>('/api/catalog/refresh', {
    method: 'POST',
    body: JSON.stringify({ productIds }),
    skipAuthRefresh: true,
  });
  return data.items;
}
