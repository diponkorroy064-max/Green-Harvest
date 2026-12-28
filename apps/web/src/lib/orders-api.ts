import type { AppLocale } from '@/i18n/routing';
import { apiFetch } from './api-client';

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'COLLECTED' | 'DELIVERED' | 'CANCELLED';

export interface ConsumerAddress {
  id: string;
  userId: string;
  cityId: string;
  recipientName: string;
  phone: string;
  streetAddress: string;
  area: string;
  isDefault: boolean;
  city: {
    id: string;
    name: string;
    nameBn: string;
    deliveryFee: string;
  };
}

export interface CreateAddressPayload {
  cityId: string;
  recipientName: string;
  phone: string;
  streetAddress: string;
  area: string;
  isDefault?: boolean;
}

export interface PlacedOrderItem {
  id: string;
  productId: string;
  productTitleSnapshot: string;
  quantity: string;
  unitPrice: string;
  lineTotal: string;
  review?: {
    id: string;
    rating: number;
    comment: string | null;
  } | null;
}

export interface OrderStatusHistoryEntry {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  changedById: string;
  note: string | null;
  createdAt: string;
}

export interface PlacedOrder {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: string;
  shippingAddressSnapshot: string;
  subtotal: string;
  deliveryFee: string;
  totalAmount: string;
  items: PlacedOrderItem[];
  statusHistory: OrderStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedOrdersResponse {
  items: PlacedOrder[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CreatedReview {
  id: string;
  orderItemId: string;
  productId: string;
  rating: number;
  comment: string | null;
}

export async function fetchConsumerAddresses(): Promise<ConsumerAddress[]> {
  const data = await apiFetch<{ addresses: ConsumerAddress[] }>('/api/addresses', {
    method: 'GET',
  });
  return data.addresses;
}

export async function createConsumerAddress(input: CreateAddressPayload): Promise<ConsumerAddress> {
  const data = await apiFetch<{ address: ConsumerAddress }>('/api/addresses', {
    method: 'POST',
    body: { ...input },
  });
  return data.address;
}

export async function placeOrder(
  input: {
    addressId: string;
    items: Array<{ productId: string; quantity: number }>;
  },
  idempotencyKey: string,
  locale: AppLocale,
): Promise<PlacedOrder> {
  const data = await apiFetch<{ order: PlacedOrder }>('/api/orders', {
    method: 'POST',
    headers: {
      'Idempotency-Key': idempotencyKey,
      'Accept-Language': locale,
    },
    body: input,
  });
  return data.order;
}

export async function fetchConsumerOrders(query?: {
  status?: OrderStatus;
  page?: number;
  limit?: number;
}): Promise<PaginatedOrdersResponse> {
  const params = new URLSearchParams();
  if (query?.status) params.set('status', query.status);
  if (query?.page && query.page > 1) params.set('page', String(query.page));
  if (query?.limit) params.set('limit', String(query.limit));
  const qs = params.toString();
  return apiFetch<PaginatedOrdersResponse>(qs ? `/api/orders?${qs}` : '/api/orders', {
    method: 'GET',
  });
}

export async function fetchConsumerOrderDetail(orderId: string): Promise<PlacedOrder> {
  const data = await apiFetch<{ order: PlacedOrder }>(
    `/api/orders/${encodeURIComponent(orderId)}`,
    {
      method: 'GET',
    },
  );
  return data.order;
}

export async function cancelConsumerOrder(
  orderId: string,
  note: string | undefined,
  locale: AppLocale,
): Promise<PlacedOrder> {
  const data = await apiFetch<{ order: PlacedOrder }>(
    `/api/orders/${encodeURIComponent(orderId)}/cancel`,
    {
      method: 'PATCH',
      headers: {
        'Accept-Language': locale,
      },
      body: note ? { note } : {},
    },
  );
  return data.order;
}

export async function submitOrderItemReview(input: {
  orderItemId: string;
  rating: number;
  comment?: string;
}): Promise<CreatedReview> {
  const data = await apiFetch<{ review: CreatedReview }>('/api/reviews', {
    method: 'POST',
    body: {
      orderItemId: input.orderItemId,
      rating: input.rating,
      ...(input.comment ? { comment: input.comment } : {}),
    },
  });
  return data.review;
}
