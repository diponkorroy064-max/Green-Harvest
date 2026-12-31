import type { AppLocale } from '@/i18n/routing';
import { apiFetch } from './api-client';
import type { PublicCategory, PublicCity } from './catalog-api';
import type { FarmerPayoutRecord, FarmerProduct, FarmerProfile, PayoutStatus } from './farmer-api';
import type { OrderStatus, PlacedOrder } from './orders-api';

export interface PendingFarmerProfile extends FarmerProfile {
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string;
  };
}

export interface PendingProduct extends FarmerProduct {
  farmer: {
    id: string;
    name: string;
    email: string;
    farmName: string | null;
    district: string | null;
  };
}

export interface AdminStatsSummary {
  orders: {
    total: number;
    pending: number;
    confirmed: number;
    collected: number;
    delivered: number;
    cancelled: number;
  };
  sales: {
    deliveredSubtotal: string;
    deliveredDeliveryFees: string;
    deliveredTotal: string;
  };
  commission: {
    totalCommission: string;
    netFarmerEarnings: string;
  };
  payouts: {
    pendingTotal: string;
    paidTotal: string;
  };
}

export interface AdminOrder extends PlacedOrder {
  cityId: string;
  consumer: {
    id: string;
    name: string;
    email: string;
  };
}

export interface PaginatedAdminOrdersResponse {
  items: AdminOrder[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function fetchAdminStats(): Promise<AdminStatsSummary> {
  const data = await apiFetch<{ summary: AdminStatsSummary }>('/api/stats/summary', {
    method: 'GET',
  });
  return data.summary;
}

export async function fetchPendingFarmers(): Promise<PendingFarmerProfile[]> {
  const data = await apiFetch<{ profiles: PendingFarmerProfile[] }>('/api/farmers/pending', {
    method: 'GET',
  });
  return data.profiles;
}

export async function approveFarmerProfile(id: string): Promise<FarmerProfile> {
  const data = await apiFetch<{ profile: FarmerProfile }>(
    `/api/farmers/${encodeURIComponent(id)}/approve`,
    { method: 'PATCH' },
  );
  return data.profile;
}

export async function rejectFarmerProfile(id: string, reason: string): Promise<FarmerProfile> {
  const data = await apiFetch<{ profile: FarmerProfile }>(
    `/api/farmers/${encodeURIComponent(id)}/reject`,
    { method: 'PATCH', body: { reason } },
  );
  return data.profile;
}

export async function fetchPendingProducts(): Promise<PendingProduct[]> {
  const data = await apiFetch<{ products: PendingProduct[] }>('/api/products/pending', {
    method: 'GET',
  });
  return data.products;
}

export async function approvePendingProduct(id: string): Promise<FarmerProduct> {
  const data = await apiFetch<{ product: FarmerProduct }>(
    `/api/products/${encodeURIComponent(id)}/approve`,
    { method: 'PATCH' },
  );
  return data.product;
}

export async function rejectPendingProduct(id: string, reason: string): Promise<FarmerProduct> {
  const data = await apiFetch<{ product: FarmerProduct }>(
    `/api/products/${encodeURIComponent(id)}/reject`,
    { method: 'PATCH', body: { reason } },
  );
  return data.product;
}

export async function fetchApprovedProducts(): Promise<PendingProduct[]> {
  const data = await apiFetch<{ products: PendingProduct[] }>('/api/products/approved', {
    method: 'GET',
  });
  return data.products;
}

export async function toggleProductFeatured(
  id: string,
  isFeatured: boolean,
): Promise<FarmerProduct> {
  const data = await apiFetch<{ product: FarmerProduct }>(
    `/api/products/${encodeURIComponent(id)}/featured`,
    { method: 'PATCH', body: { isFeatured } },
  );
  return data.product;
}

export async function fetchAdminOrders(query?: {
  status?: OrderStatus;
  cityId?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedAdminOrdersResponse> {
  const params = new URLSearchParams();
  if (query?.status) params.set('status', query.status);
  if (query?.cityId) params.set('cityId', query.cityId);
  if (query?.page && query.page > 1) params.set('page', String(query.page));
  if (query?.limit) params.set('limit', String(query.limit));
  const qs = params.toString();
  return apiFetch<PaginatedAdminOrdersResponse>(qs ? `/api/orders?${qs}` : '/api/orders', {
    method: 'GET',
  });
}

export async function adminUpdateOrderStatus(
  orderId: string,
  status: OrderStatus,
  note: string | undefined,
  locale: AppLocale,
): Promise<PlacedOrder> {
  const data = await apiFetch<{ order: PlacedOrder }>(
    `/api/orders/${encodeURIComponent(orderId)}/status`,
    {
      method: 'PATCH',
      headers: { 'Accept-Language': locale },
      body: { status, ...(note ? { note } : {}) },
    },
  );
  return data.order;
}

export async function adminCreateCity(input: {
  name: string;
  nameBn: string;
  deliveryFee: number;
}): Promise<PublicCity> {
  const data = await apiFetch<{ city: PublicCity }>('/api/cities', {
    method: 'POST',
    body: input,
  });
  return data.city;
}

export async function adminUpdateCity(
  id: string,
  input: { deliveryFee?: number; name?: string; nameBn?: string },
): Promise<PublicCity> {
  const data = await apiFetch<{ city: PublicCity }>(`/api/cities/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: input,
  });
  return data.city;
}

export async function adminDeactivateCity(id: string): Promise<PublicCity> {
  const data = await apiFetch<{ city: PublicCity }>(
    `/api/cities/${encodeURIComponent(id)}/deactivate`,
    { method: 'PATCH' },
  );
  return data.city;
}

export async function adminCreateCategory(input: {
  name: string;
  nameBn: string;
  slug: string;
}): Promise<PublicCategory> {
  const data = await apiFetch<{ category: PublicCategory }>('/api/categories', {
    method: 'POST',
    body: input,
  });
  return data.category;
}

export async function adminDeactivateCategory(id: string): Promise<PublicCategory> {
  const data = await apiFetch<{ category: PublicCategory }>(
    `/api/categories/${encodeURIComponent(id)}/deactivate`,
    { method: 'PATCH' },
  );
  return data.category;
}

export async function fetchAdminPayouts(query?: {
  status?: PayoutStatus;
  farmerId?: string;
}): Promise<FarmerPayoutRecord[]> {
  const params = new URLSearchParams();
  if (query?.status) params.set('status', query.status);
  if (query?.farmerId) params.set('farmerId', query.farmerId);
  const qs = params.toString();
  const data = await apiFetch<{ payouts: FarmerPayoutRecord[] }>(
    qs ? `/api/payouts?${qs}` : '/api/payouts',
    { method: 'GET' },
  );
  return data.payouts;
}

export async function adminCreatePayout(input: {
  farmerId: string;
  reference?: string;
  markAsPaid?: boolean;
}): Promise<FarmerPayoutRecord> {
  const data = await apiFetch<{ payout: FarmerPayoutRecord }>('/api/payouts', {
    method: 'POST',
    body: { ...input },
  });
  return data.payout;
}

export async function adminMarkPayoutPaid(
  id: string,
  reference?: string,
): Promise<FarmerPayoutRecord> {
  const data = await apiFetch<{ payout: FarmerPayoutRecord }>(
    `/api/payouts/${encodeURIComponent(id)}/mark-paid`,
    {
      method: 'PATCH',
      body: reference ? { reference } : {},
    },
  );
  return data.payout;
}

export type ContactMessageStatus = 'NEW' | 'RESOLVED';

export interface AdminContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: ContactMessageStatus;
  createdAt: string;
  isMasked: boolean;
}

export interface PaginatedAdminContactMessagesResponse {
  items: AdminContactMessage[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function fetchAdminContactMessages(query?: {
  status?: ContactMessageStatus;
  page?: number;
  limit?: number;
}): Promise<PaginatedAdminContactMessagesResponse> {
  const params = new URLSearchParams();
  if (query?.status) params.set('status', query.status);
  if (query?.page && query.page > 1) params.set('page', String(query.page));
  if (query?.limit) params.set('limit', String(query.limit));
  const qs = params.toString();
  return apiFetch<PaginatedAdminContactMessagesResponse>(
    qs ? `/api/contact?${qs}` : '/api/contact',
    { method: 'GET' },
  );
}

export async function fetchAdminContactMessage(id: string): Promise<AdminContactMessage> {
  const data = await apiFetch<{ contactMessage: AdminContactMessage }>(
    `/api/contact/${encodeURIComponent(id)}`,
    { method: 'GET' },
  );
  return data.contactMessage;
}

export async function resolveAdminContactMessage(id: string): Promise<AdminContactMessage> {
  const data = await apiFetch<{ contactMessage: AdminContactMessage }>(
    `/api/contact/${encodeURIComponent(id)}/resolve`,
    { method: 'PATCH' },
  );
  return data.contactMessage;
}
