import { emitCartCount } from './cart';
import { apiGet, apiPost } from './client';
import type {
  Order,
  OrderHistoryEntry,
  OrderItem,
  OrderItemOption,
  OrderPage,
  OrderStatus,
  PaymentResponse,
} from './types';

const API_BASE = '/api/v1';

export interface CreateOrderRequest {
  pickupType: 'ASAP';
  cartId: string;
  note: string;
}

function normalizeOrderItem(raw: Record<string, unknown>): OrderItem {
  const rawOptions = Array.isArray(raw.options) ? raw.options : [];
  const options: OrderItemOption[] = rawOptions.map((opt) => {
    const o = opt as Record<string, unknown>;
    return {
      optionId:
        o.option_id !== undefined
          ? String(o.option_id)
          : o.optionId !== undefined
            ? String(o.optionId)
            : undefined,
      groupName: String(o.group_name ?? o.groupName ?? ''),
      optionName: String(o.option_name ?? o.optionName ?? ''),
      extraPrice: Number(o.extra_price ?? o.extraPrice ?? 0),
    };
  });

  return {
    id: String(raw.id ?? ''),
    variantId:
      raw.variant_id !== undefined
        ? String(raw.variant_id)
        : raw.variantId !== undefined
          ? String(raw.variantId)
          : undefined,
    sku:
      raw.sku !== undefined && raw.sku !== null
        ? String(raw.sku)
        : undefined,
    productName: String(raw.product_name ?? raw.productName ?? ''),
    variantName: String(raw.variant_name ?? raw.variantName ?? ''),
    quantity: Number(raw.quantity ?? 1),
    unitPrice: Number(raw.unit_price ?? raw.unitPrice ?? 0),
    options,
  };
}

function normalizeHistoryEntry(raw: Record<string, unknown>): OrderHistoryEntry {
  return {
    id: Number(raw.id ?? 0),
    status: String(raw.status ?? 'PENDING_PAYMENT') as OrderStatus,
    reason: raw.reason !== undefined && raw.reason !== null ? String(raw.reason) : null,
    createdAt: String(raw.created_at ?? raw.createdAt ?? ''),
  };
}

export function normalizeOrder(raw: Record<string, unknown>): Order {
  const rawItems = Array.isArray(raw.items) ? raw.items : undefined;
  const rawHistory = Array.isArray(raw.history) ? raw.history : undefined;
  return {
    orderId: String(raw.id ?? raw.orderId ?? ''),
    orderNumber: String(raw.order_number ?? raw.orderNumber ?? ''),
    status: String(raw.status ?? 'PENDING_PAYMENT') as OrderStatus,
    subtotal: raw.subtotal !== undefined ? Number(raw.subtotal) : undefined,
    discount: raw.discount !== undefined ? Number(raw.discount) : undefined,
    total: Number(raw.total ?? 0),
    currency: typeof raw.currency === 'string' ? raw.currency : 'THB',
    pickupType:
      typeof raw.pickupType === 'string'
        ? raw.pickupType
        : typeof raw.pickup_type === 'string'
          ? raw.pickup_type
          : 'ASAP',
    note: raw.note !== undefined && raw.note !== null ? String(raw.note) : null,
    createdAt:
      raw.created_at !== undefined
        ? String(raw.created_at)
        : raw.createdAt !== undefined
          ? String(raw.createdAt)
          : undefined,
    expiresAt:
      raw.expires_at !== undefined
        ? String(raw.expires_at)
        : raw.expiresAt !== undefined
          ? String(raw.expiresAt)
          : undefined,
    completedAt:
      raw.completed_at !== undefined && raw.completed_at !== null
        ? String(raw.completed_at)
        : raw.completedAt !== undefined && raw.completedAt !== null
          ? String(raw.completedAt)
          : null,
    items: rawItems
      ? rawItems.map((it) => normalizeOrderItem(it as Record<string, unknown>))
      : undefined,
    history: rawHistory
      ? rawHistory.map((h) => normalizeHistoryEntry(h as Record<string, unknown>))
      : undefined,
  };
}

export function normalizeOrderList(
  raw: Record<string, unknown>[] | Record<string, unknown>,
  page: number,
  size: number
): OrderPage {
  if (Array.isArray(raw)) {
    const content = raw.map((item) => normalizeOrder(item));
    return {
      content,
      page,
      size,
      totalElements: content.length,
    };
  }
  const rawContent = Array.isArray(raw.content) ? raw.content : [];
  return {
    content: rawContent.map((item) =>
      normalizeOrder(item as Record<string, unknown>)
    ),
    page: Number(raw.page ?? page),
    size: Number(raw.size ?? size),
    totalElements: Number(raw.totalElements ?? rawContent.length),
  };
}

export async function createOrder(
  payload: CreateOrderRequest,
  idempotencyKey: string
): Promise<Order> {
  const raw = await apiPost<Record<string, unknown>>(
    `${API_BASE}/orders`,
    payload,
    {
      'Idempotency-Key': idempotencyKey,
    }
  );
  const order = normalizeOrder(raw);
  emitCartCount(0);
  return order;
}

export async function getMyOrders(
  page = 0,
  size = 20,
  signal?: AbortSignal
): Promise<OrderPage> {
  const query = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  const raw = await apiGet<Record<string, unknown>[] | Record<string, unknown>>(
    `${API_BASE}/orders?${query.toString()}`,
    signal
  );
  return normalizeOrderList(raw, page, size);
}

export async function getOrderById(id: string, signal?: AbortSignal): Promise<Order> {
  const raw = await apiGet<Record<string, unknown>>(
    `${API_BASE}/orders/${encodeURIComponent(id)}`,
    signal
  );
  return normalizeOrder(raw);
}

export async function cancelOrder(id: string): Promise<Order> {
  const raw = await apiPost<Record<string, unknown>>(
    `${API_BASE}/orders/${encodeURIComponent(id)}/cancel`
  );
  return normalizeOrder(raw);
}

export async function payOrderMock(
  id: string,
  idempotencyKey: string
): Promise<PaymentResponse> {
  const raw = await apiPost<Record<string, unknown>>(
    `${API_BASE}/orders/${encodeURIComponent(id)}/payments/mock`,
    {},
    {
      'Idempotency-Key': idempotencyKey,
    }
  );
  return {
    paymentId: String(raw.id ?? raw.paymentId ?? ''),
    orderId: String(raw.orderId ?? id),
    status: String(raw.status ?? 'PAID') as PaymentResponse['status'],
    amount: Number(raw.amount ?? 0),
    paidAt:
      raw.paid_at !== undefined && raw.paid_at !== null
        ? String(raw.paid_at)
        : raw.paidAt !== undefined && raw.paidAt !== null
          ? String(raw.paidAt)
          : null,
  };
}
