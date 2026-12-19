import { apiDelete, apiGet, apiPatch, apiPost } from './client';
import type { Cart, CartItem, CartItemOption } from './types';

const API_BASE = '/api/v1';

export interface AddCartItemRequest {
  productId: string;
  variantId?: string;
  quantity: number;
  optionIds?: string[];
}

export interface UpdateCartItemRequest {
  quantity: number;
}

function normalizeCartItem(raw: Record<string, unknown>): CartItem {
  const quantity = Number(raw.quantity ?? 1);
  const unitPrice = Number(raw.unit_price ?? raw.unitPrice ?? 0);
  const lineTotal =
    raw.line_total !== undefined
      ? Number(raw.line_total)
      : raw.lineTotal !== undefined
        ? Number(raw.lineTotal)
        : unitPrice * quantity;

  let options: CartItemOption[] = [];
  if (Array.isArray(raw.options)) {
    options = raw.options.map((opt) => {
      const o = opt as Record<string, unknown>;
      return {
        optionId: String(o.option_id ?? o.optionId ?? ''),
        groupId:
          o.group_id !== undefined
            ? String(o.group_id)
            : o.groupId !== undefined
              ? String(o.groupId)
              : undefined,
        groupName:
          o.group_name !== undefined
            ? String(o.group_name)
            : o.groupName !== undefined
              ? String(o.groupName)
              : undefined,
        optionName:
          o.option_name !== undefined
            ? String(o.option_name)
            : o.optionName !== undefined
              ? String(o.optionName)
              : undefined,
        extraPrice:
          o.extra_price !== undefined
            ? Number(o.extra_price)
            : o.extraPrice !== undefined
              ? Number(o.extraPrice)
              : undefined,
      };
    });
  } else if (Array.isArray(raw.option_ids)) {
    options = (raw.option_ids as string[]).map((optionId) => ({
      optionId: String(optionId),
    }));
  }

  return {
    id: String(raw.id ?? ''),
    productId: String(raw.product_id ?? raw.productId ?? ''),
    sku:
      raw.sku !== undefined && raw.sku !== null
        ? String(raw.sku)
        : undefined,
    productName: String(raw.product_name ?? raw.productName ?? ''),
    variantId: String(raw.variant_id ?? raw.variantId ?? ''),
    variantName:
      raw.variant_name !== undefined
        ? String(raw.variant_name)
        : raw.variantName !== undefined
          ? String(raw.variantName)
          : undefined,
    quantity,
    unitPrice,
    lineTotal,
    available: raw.available !== false,
    options,
  };
}

export function normalizeCart(raw: Record<string, unknown>): Cart {
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items = rawItems.map((item) =>
    normalizeCartItem(item as Record<string, unknown>)
  );
  const computedTotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const total = raw.total !== undefined ? Number(raw.total) : computedTotal;
  const subtotal = raw.subtotal !== undefined ? Number(raw.subtotal) : total;

  return {
    cartId: String(raw.id ?? raw.cartId ?? ''),
    items,
    subtotal,
    total,
    currency: typeof raw.currency === 'string' ? raw.currency : 'THB',
  };
}

export const CART_COUNT_EVENT = 'brewspace:cart-count';

export function emitCartCount(count: number): void {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent<number>(CART_COUNT_EVENT, { detail: Math.max(0, count) }));
  }
}

function broadcastCart(cart: Cart): Cart {
  const totalQty = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  emitCartCount(totalQty);
  return cart;
}

export async function getCart(signal?: AbortSignal): Promise<Cart> {
  const raw = await apiGet<Record<string, unknown>>(`${API_BASE}/cart`, signal);
  return broadcastCart(normalizeCart(raw));
}

export async function addCartItem(payload: AddCartItemRequest): Promise<Cart> {
  const raw = await apiPost<Record<string, unknown>>(
    `${API_BASE}/cart/items`,
    payload
  );
  return broadcastCart(normalizeCart(raw));
}

export async function updateCartItem(
  itemId: string,
  payload: UpdateCartItemRequest
): Promise<Cart> {
  const raw = await apiPatch<Record<string, unknown>>(
    `${API_BASE}/cart/items/${encodeURIComponent(itemId)}`,
    payload
  );
  return broadcastCart(normalizeCart(raw));
}

export async function deleteCartItem(itemId: string): Promise<Cart | void> {
  const raw = await apiDelete<Record<string, unknown> | void>(
    `${API_BASE}/cart/items/${encodeURIComponent(itemId)}`
  );
  if (!raw) return undefined;
  return broadcastCart(normalizeCart(raw));
}
