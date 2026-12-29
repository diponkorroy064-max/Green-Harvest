import { ApiClientError, apiFetch } from './api-client';
import type { OrderStatus } from './orders-api';

export type FarmerApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ProductStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ARCHIVED';
export type PayoutStatus = 'PENDING' | 'PAID';

export interface FarmerProfile {
  id: string;
  userId: string;
  farmName: string;
  bio: string | null;
  district: string;
  payoutAccountDetails: string | null;
  status: FarmerApprovalStatus;
  rejectionReason: string | null;
  isVerified: boolean;
}

export interface FarmerProductImage {
  id: string;
  url: string;
  sortOrder: number;
  isPrimary: boolean;
}

export interface FarmerProduct {
  id: string;
  categoryId: string;
  title: string;
  titleBn: string;
  description: string;
  descriptionBn: string;
  unitPrice: string;
  unit: string;
  stockQuantity: string;
  grade: string;
  harvestDate: string;
  shelfLifeDays: number;
  discountPercent: number | null;
  discountEndsAt: string | null;
  isFeatured: boolean;
  status: ProductStatus;
  rejectionReason: string | null;
  category: {
    id: string;
    name: string;
    nameBn: string;
    slug: string;
  };
  cities: Array<{
    id: string;
    name: string;
    nameBn: string;
  }>;
  images: FarmerProductImage[];
}

export interface CreateFarmerProfilePayload {
  farmName: string;
  district: string;
  bio?: string;
  payoutAccountDetails?: string;
}

export interface ProductFormPayload {
  categoryId: string;
  title: string;
  titleBn: string;
  description: string;
  descriptionBn: string;
  unitPrice: number;
  unit: string;
  stockQuantity: number;
  grade: string;
  harvestDate: string;
  shelfLifeDays: number;
  cityIds: string[];
}

export async function fetchOwnFarmerProfile(): Promise<FarmerProfile | null> {
  try {
    const data = await apiFetch<{ profile: FarmerProfile }>('/api/farmers/me', { method: 'GET' });
    return data.profile;
  } catch (err: unknown) {
    if (err instanceof ApiClientError && err.status === 404) {
      return null;
    }
    throw err;
  }
}

export async function createOwnFarmerProfile(
  input: CreateFarmerProfilePayload,
): Promise<FarmerProfile> {
  const data = await apiFetch<{ profile: FarmerProfile }>('/api/farmers/me', {
    method: 'POST',
    body: { ...input },
  });
  return data.profile;
}

export async function fetchFarmerProducts(): Promise<FarmerProduct[]> {
  const data = await apiFetch<{ products: FarmerProduct[] }>('/api/products/mine', {
    method: 'GET',
  });
  return data.products;
}

export async function createFarmerProduct(input: ProductFormPayload): Promise<FarmerProduct> {
  const data = await apiFetch<{ product: FarmerProduct }>('/api/products/mine', {
    method: 'POST',
    body: { ...input },
  });
  return data.product;
}

export async function updateFarmerProduct(
  productId: string,
  input: ProductFormPayload,
): Promise<FarmerProduct> {
  const data = await apiFetch<{ product: FarmerProduct }>(
    `/api/products/mine/${encodeURIComponent(productId)}`,
    {
      method: 'PATCH',
      body: { ...input },
    },
  );
  return data.product;
}

export async function archiveFarmerProduct(productId: string): Promise<FarmerProduct> {
  const data = await apiFetch<{ product: FarmerProduct }>(
    `/api/products/mine/${encodeURIComponent(productId)}/archive`,
    {
      method: 'PATCH',
    },
  );
  return data.product;
}

export async function setFarmerProductDiscount(
  productId: string,
  input: { discountPercent: number | null; discountEndsAt?: string | null },
): Promise<FarmerProduct> {
  const data = await apiFetch<{ product: FarmerProduct }>(
    `/api/products/mine/${encodeURIComponent(productId)}/discount`,
    {
      method: 'PATCH',
      body: input,
    },
  );
  return data.product;
}

export async function uploadFarmerProductImage(
  productId: string,
  file: File,
): Promise<FarmerProductImage> {
  const form = new FormData();
  form.append('image', file);
  const data = await apiFetch<{ image: FarmerProductImage }>(
    `/api/products/mine/${encodeURIComponent(productId)}/images`,
    {
      method: 'POST',
      body: form,
    },
  );
  return data.image;
}

export async function deleteFarmerProductImage(productId: string, imageId: string): Promise<void> {
  await apiFetch<{ deletedImageId: string }>(
    `/api/products/mine/${encodeURIComponent(productId)}/images/${encodeURIComponent(imageId)}`,
    {
      method: 'DELETE',
    },
  );
}

export interface FarmerOrderItem {
  id: string;
  productId: string;
  farmerId: string;
  payoutId: string | null;
  productTitleSnapshot: string;
  quantity: string;
  unitPrice: string;
  commissionRate: string;
  commissionAmount: string;
  lineTotal: string;
}

export interface FarmerReceivedOrder {
  id: string;
  orderNumber: string;
  cityId: string;
  cityName: string;
  cityNameBn: string;
  status: OrderStatus;
  paymentMethod: string;
  items: FarmerOrderItem[];
  farmerSubtotal: string;
  farmerCommissionTotal: string;
  farmerNetEarnings: string;
  createdAt: string;
}

export interface PaginatedFarmerOrdersResponse {
  items: FarmerReceivedOrder[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface FarmerPayoutRecord {
  id: string;
  farmerId: string;
  grossAmount: string;
  commissionTotal: string;
  netAmount: string;
  status: PayoutStatus;
  reference: string | null;
  paidAt: string | null;
  itemCount: number;
  createdAt: string;
}

export interface FarmerEarningsResponse {
  pendingTotal: string;
  paidTotal: string;
  breakdown: {
    unpaidDeliveredNet: string;
    pendingPayoutsNet: string;
    grossDeliveredTotal: string;
    commissionDeliveredTotal: string;
    netDeliveredTotal: string;
  };
  payouts: FarmerPayoutRecord[];
}

export async function fetchFarmerOrders(query?: {
  status?: OrderStatus;
  page?: number;
  limit?: number;
}): Promise<PaginatedFarmerOrdersResponse> {
  const params = new URLSearchParams();
  if (query?.status) params.set('status', query.status);
  if (query?.page && query.page > 1) params.set('page', String(query.page));
  if (query?.limit) params.set('limit', String(query.limit));
  const qs = params.toString();
  return apiFetch<PaginatedFarmerOrdersResponse>(qs ? `/api/orders?${qs}` : '/api/orders', {
    method: 'GET',
  });
}

export async function fetchFarmerEarnings(): Promise<FarmerEarningsResponse> {
  return apiFetch<FarmerEarningsResponse>('/api/payouts/mine', {
    method: 'GET',
  });
}
