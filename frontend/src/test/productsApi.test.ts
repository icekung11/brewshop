import { describe, expect, it, vi } from 'vitest';
import { getProductById, getProducts } from '../lib/api/products';
import { ApiClientError } from '../lib/api/client';
import { formatThb } from '../lib/utils/currency';

describe('formatThb', () => {
  it('formats baht prices with two decimal places matching UI/UX spec', () => {
    expect(formatThb(85)).toBe('฿85.00');
    expect(formatThb(115.5)).toBe('฿115.50');
    expect(formatThb(1200)).toBe('฿1,200.00');
    expect(formatThb(Number.NaN)).toBe('฿-');
  });
});

describe('products API client', () => {
  it('calls GET /api/v1/products?page=0&size=20 and parses page response', async () => {
    const payload = {
      content: [
        {
          id: '11111111-1111-1111-1111-111111111111',
          name: 'Iced Latte',
          description: 'Espresso with fresh milk',
          price: 85,
          available: true,
        },
      ],
      page: 0,
      size: 20,
      totalElements: 1,
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const result = await getProducts({ page: 0, size: 20 });

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/products?page=0&size=20',
      expect.objectContaining({ method: 'GET' })
    );
    expect(result).toEqual(payload);
  });

  it('parses 404 error body with code, message, fieldErrors, and traceId', async () => {
    const errorPayload = {
      code: 'PRODUCT_NOT_FOUND',
      message: 'ไม่พบสินค้าในระบบ',
      fieldErrors: [{ field: 'id', message: 'ไม่พบรหัสสินค้า' }],
      traceId: 'trace-404-abc',
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(errorPayload), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    let caught: unknown;
    try {
      await getProductById('22222222-2222-2222-2222-222222222222');
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ApiClientError);
    const apiErr = caught as ApiClientError;
    expect(apiErr.status).toBe(404);
    expect(apiErr.code).toBe('PRODUCT_NOT_FOUND');
    expect(apiErr.message).toBe('ไม่พบสินค้าในระบบ');
    expect(apiErr.traceId).toBe('trace-404-abc');
    expect(apiErr.fieldErrors).toEqual(errorPayload.fieldErrors);
  });

  it('throws NETWORK_ERROR when fetch rejects', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(getProducts()).rejects.toMatchObject({
      name: 'ApiClientError',
      code: 'NETWORK_ERROR',
    });
  });
});
