export type RoleCode = 'CUSTOMER' | 'BARISTA' | 'ADMIN' | 'OWNER';

export interface ProductVariant {
  id: string;
  name: string;
  price: number;
  available: boolean;
}

export interface OptionValue {
  id: string;
  name: string;
  extraPrice: number;
}

export interface OptionGroup {
  id: string;
  name: string;
  minChoices: number;
  maxChoices: number;
  values: OptionValue[];
}

export interface Product {
  sku?: string;
  ingredients?: string | null;
  allergens?: string | null;
  id: string;
  name: string;
  description: string | null;
  price: number;
  available: boolean;
  categoryId?: string | null;
  categoryName?: string | null;
  imageUrl?: string | null;
  variants?: ProductVariant[];
  optionGroups?: OptionGroup[];
}

export interface ProductPage {
  content: Product[];
  page: number;
  size: number;
  totalElements: number;
}

export interface Category {
  id: string;
  name: string;
}

export interface FieldError {
  field?: string;
  message?: string;
}

export interface ApiErrorBody {
  code?: string;
  message?: string;
  fieldErrors?: FieldError[] | Record<string, string> | null;
  traceId?: string;
}

export interface AuthUser {
  id?: string;
  email: string;
  displayName?: string;
  roles: RoleCode[];
}

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  tokenType?: string;
  expiresIn?: number;
  user?: AuthUser;
}

export interface CartItemOption {
  optionId: string;
  groupId?: string;
  groupName?: string;
  optionName?: string;
  extraPrice?: number;
}

export interface CartItem {
  id: string;
  productId: string;
  sku?: string;
  productName: string;
  variantId: string;
  variantName?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  available?: boolean;
  options: CartItemOption[];
}

export interface Cart {
  cartId: string;
  items: CartItem[];
  subtotal: number;
  total: number;
  currency: string;
}

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'COMPLETED'
  | 'CANCELLED';

export interface OrderItemOption {
  optionId?: string;
  groupName: string;
  optionName: string;
  extraPrice: number;
}

export interface OrderItem {
  id: string;
  variantId?: string;
  sku?: string;
  productName: string;
  variantName: string;
  quantity: number;
  unitPrice: number;
  options?: OrderItemOption[];
}

export interface OrderHistoryEntry {
  id: number;
  status: OrderStatus;
  reason?: string | null;
  createdAt: string;
}

export interface Order {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  subtotal?: number;
  discount?: number;
  total: number;
  currency: string;
  pickupType?: string;
  note?: string | null;
  createdAt?: string;
  expiresAt?: string;
  completedAt?: string | null;
  items?: OrderItem[];
  history?: OrderHistoryEntry[];
}

export interface OrderPage {
  content: Order[];
  page: number;
  size: number;
  totalElements: number;
}

export interface PaymentResponse {
  paymentId: string;
  orderId: string;
  status: 'PENDING' | 'PAID' | 'FAILED' | 'RECONCILIATION';
  amount: number;
  paidAt?: string | null;
}

export interface Ingredient {
  id: string;
  name: string;
  unit: string;
  onHand: number;
  reserved: number;
  available: number;
  unitCost: number;
  lowStockThreshold: number;
}

export interface TopMenuItem {
  productName: string;
  quantity: number;
  revenue: number;
}

export interface SalesReport {
  completedOrders: number;
  grossSales: number;
  netSales: number;
  topMenus: TopMenuItem[];
  lowStockIngredients: Ingredient[];
  page: number;
  size: number;
  totalElements: number;
}

export interface AuditLog {
  id: number;
  actorId?: string | null;
  actorName?: string | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: string | null;
  createdAt: string;
}

export interface CacheStatus {
  provider: string;
  endpoint: string;
  connected: boolean;
  mode: 'REDIS_ACTIVE' | 'POSTGRES_DIRECT_FALLBACK' | string;
  ttlSeconds: number;
  catalogVersion: number;
}
