import { apiDelete, apiGet, apiPatch, apiPost } from './client';
import type {
  AuditLog,
  CacheStatus,
  Ingredient,
  Product,
  SalesReport,
  TopMenuItem,
} from './types';

const API_BASE = '/api/v1';

export interface AdminProductPayload {
  name: string;
  description: string;
  price: number;
  available: boolean;
  ingredients?: string | null;
  allergens?: string | null;
  categoryName?: string | null;
  imageUrl?: string | null;
}

export interface AdminIngredientPayload {
  name: string;
  unit: string;
  unitCost: number;
  lowStockThreshold: number;
}

export interface InventoryAdjustmentPayload {
  ingredientId: string;
  kind: 'RECEIVE' | 'ADJUST';
  amount: number;
  reason: string;
}

function normalizeIngredient(raw: Record<string, unknown>): Ingredient {
  return {
    id: String(raw.id ?? ''),
    name: String(raw.name ?? ''),
    unit: String(raw.unit ?? ''),
    onHand: Number(raw.on_hand ?? raw.onHand ?? 0),
    reserved: Number(raw.reserved ?? 0),
    available: Number(raw.available ?? 0),
    unitCost: Number(raw.unit_cost ?? raw.unitCost ?? 0),
    lowStockThreshold: Number(
      raw.low_stock_threshold ?? raw.lowStockThreshold ?? 0
    ),
  };
}

function normalizeAuditDetails(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed && trimmed !== '{}' ? trimmed : null;
  }
  if (typeof raw === 'object') {
    const entries = Object.entries(raw as Record<string, unknown>);
    if (entries.length === 0) return null;
    try {
      return JSON.stringify(raw);
    } catch {
      return null;
    }
  }
  return String(raw);
}

function normalizeAuditLog(raw: Record<string, unknown>): AuditLog {
  return {
    id: Number(raw.id ?? 0),
    actorId:
      raw.actor_id !== undefined && raw.actor_id !== null
        ? String(raw.actor_id)
        : raw.actorId !== undefined && raw.actorId !== null
          ? String(raw.actorId)
          : null,
    actorName:
      raw.actor_name !== undefined && raw.actor_name !== null
        ? String(raw.actor_name)
        : raw.actorName !== undefined && raw.actorName !== null
          ? String(raw.actorName)
          : null,
    actorEmail:
      raw.actor_email !== undefined && raw.actor_email !== null
        ? String(raw.actor_email)
        : raw.actorEmail !== undefined && raw.actorEmail !== null
          ? String(raw.actorEmail)
          : null,
    action: String(raw.action ?? ''),
    entityType: String(raw.entity_type ?? raw.entityType ?? ''),
    entityId:
      raw.entity_id !== undefined && raw.entity_id !== null
        ? String(raw.entity_id)
        : raw.entityId !== undefined && raw.entityId !== null
          ? String(raw.entityId)
          : null,
    details: normalizeAuditDetails(raw.details),
    createdAt: String(raw.created_at ?? raw.createdAt ?? ''),
  };
}

function normalizeTopMenu(raw: Record<string, unknown>): TopMenuItem {
  return {
    productName: String(raw.product_name ?? raw.productName ?? ''),
    quantity: Number(raw.quantity ?? 0),
    revenue: Number(raw.revenue ?? 0),
  };
}

export async function createAdminProduct(
  payload: AdminProductPayload
): Promise<Product> {
  return apiPost<Product>(`${API_BASE}/admin/products`, payload);
}

export async function updateAdminProduct(
  id: string,
  payload: Partial<AdminProductPayload>
): Promise<Product> {
  return apiPatch<Product>(
    `${API_BASE}/admin/products/${encodeURIComponent(id)}`,
    payload
  );
}

export async function deleteAdminProduct(id: string): Promise<void> {
  return apiDelete<void>(`${API_BASE}/admin/products/${encodeURIComponent(id)}`);
}

export async function uploadAdminMedia(file: File): Promise<{ imageUrl: string }> {
  const form = new FormData();
  form.append('file', file);
  return apiPost<{ imageUrl: string }>(`${API_BASE}/admin/media`, form);
}

export async function getSystemCacheStatus(
  signal?: AbortSignal
): Promise<CacheStatus> {
  return apiGet<CacheStatus>(`${API_BASE}/system/cache-status`, signal);
}

export async function getAdminIngredients(
  signal?: AbortSignal
): Promise<Ingredient[]> {
  const raw = await apiGet<Record<string, unknown>[]>(
    `${API_BASE}/admin/ingredients`,
    signal
  );
  return Array.isArray(raw) ? raw.map(normalizeIngredient) : [];
}

export async function createAdminIngredient(
  payload: AdminIngredientPayload
): Promise<Ingredient> {
  const raw = await apiPost<Record<string, unknown>>(
    `${API_BASE}/admin/ingredients`,
    payload
  );
  return normalizeIngredient(raw);
}

export async function adjustInventory(
  payload: InventoryAdjustmentPayload
): Promise<Ingredient> {
  const raw = await apiPost<Record<string, unknown>>(
    `${API_BASE}/admin/inventory/adjustments`,
    payload
  );
  return normalizeIngredient(raw);
}

function defaultBangkokDateRange(): { from: string; to: string } {
  const now = new Date();
  const to = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
  }).format(now);
  const start = new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000);
  const from = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
  }).format(start);
  return { from, to };
}

export async function getOwnerSalesReport(
  params?: { from?: string; to?: string; page?: number; size?: number },
  signal?: AbortSignal
): Promise<SalesReport> {
  const defaults = defaultBangkokDateRange();
  const page = params?.page ?? 0;
  const size = params?.size ?? 10;
  const query = new URLSearchParams({
    from: params?.from ?? defaults.from,
    to: params?.to ?? defaults.to,
    page: String(page),
    size: String(size),
  });
  const raw = await apiGet<Record<string, unknown>>(
    `${API_BASE}/owner/reports/sales?${query.toString()}`,
    signal
  );
  const rawTopMenus = Array.isArray(raw.topMenus)
    ? raw.topMenus
    : Array.isArray(raw.content)
      ? raw.content
      : [];
  const rawLowStock = Array.isArray(raw.lowStockIngredients)
    ? raw.lowStockIngredients
    : [];

  return {
    completedOrders: Number(
      raw.completed_orders ?? raw.completedOrders ?? raw.orderCount ?? 0
    ),
    grossSales: Number(raw.gross_sales ?? raw.grossSales ?? raw.totalSales ?? 0),
    netSales: Number(raw.net_sales ?? raw.netSales ?? raw.totalSales ?? 0),
    topMenus: rawTopMenus.map((row) =>
      normalizeTopMenu(row as Record<string, unknown>)
    ),
    lowStockIngredients: rawLowStock.map((row) =>
      normalizeIngredient(row as Record<string, unknown>)
    ),
    page: Number(raw.page ?? page),
    size: Number(raw.size ?? size),
    totalElements: Number(raw.totalElements ?? rawTopMenus.length),
  };
}

export async function getOwnerAuditLogs(
  page = 0,
  size = 20,
  signal?: AbortSignal
): Promise<{ content: AuditLog[]; page: number; size: number; totalElements: number }> {
  const query = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  const raw = await apiGet<Record<string, unknown>[] | Record<string, unknown>>(
    `${API_BASE}/owner/audit-logs?${query.toString()}`,
    signal
  );
  if (Array.isArray(raw)) {
    const content = raw.map(normalizeAuditLog);
    return { content, page, size, totalElements: content.length };
  }
  const rawContent = Array.isArray(raw.content) ? raw.content : [];
  return {
    content: rawContent.map((item) =>
      normalizeAuditLog(item as Record<string, unknown>)
    ),
    page: Number(raw.page ?? page),
    size: Number(raw.size ?? size),
    totalElements: Number(raw.totalElements ?? rawContent.length),
  };
}
