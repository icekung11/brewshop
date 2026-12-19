import { apiGet } from './client';
import type { Category, Product, ProductPage } from './types';

export interface GetProductsParams {
  page?: number;
  size?: number;
  categoryId?: string;
  signal?: AbortSignal;
}

const API_BASE = '/api/v1';

export async function getProducts(params: GetProductsParams = {}): Promise<ProductPage> {
  const page = params.page ?? 0;
  const size = params.size ?? 20;
  const query = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  if (params.categoryId) {
    query.set('categoryId', params.categoryId);
  }
  return apiGet<ProductPage>(`${API_BASE}/products?${query.toString()}`, params.signal);
}

export async function getProductById(id: string, signal?: AbortSignal): Promise<Product> {
  return apiGet<Product>(`${API_BASE}/products/${encodeURIComponent(id)}`, signal);
}

export async function getCategories(signal?: AbortSignal): Promise<Category[]> {
  return apiGet<Category[]>(`${API_BASE}/categories`, signal);
}
