import { apiGet, apiPatch } from './client';
import { normalizeOrder, normalizeOrderList } from './orders';
import type { Order, OrderPage, OrderStatus } from './types';

const API_BASE = '/api/v1';

export async function getStaffOrders(
  page = 0,
  size = 50,
  signal?: AbortSignal,
  status?: OrderStatus
): Promise<OrderPage> {
  const query = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  if (status) {
    query.set('status', status);
  }
  const raw = await apiGet<Record<string, unknown>[] | Record<string, unknown>>(
    `${API_BASE}/staff/orders?${query.toString()}`,
    signal
  );
  return normalizeOrderList(raw, page, size);
}

export async function updateStaffOrderStatus(
  id: string,
  status: OrderStatus
): Promise<Order> {
  const raw = await apiPatch<Record<string, unknown>>(
    `${API_BASE}/staff/orders/${encodeURIComponent(id)}/status`,
    { status }
  );
  return normalizeOrder(raw);
}
