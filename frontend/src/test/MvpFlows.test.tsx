import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../features/auth/AuthContext';
import { AppRoutes } from '../app/App';
import {
  clearAccessToken,
  getAccessToken,
  getRefreshToken,
} from '../lib/auth/tokenStore';

function renderApp(initialEntries: string[]) {
  return render(
    <AuthProvider>
      <MemoryRouter
        initialEntries={initialEntries}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('BrewSpace MVP Backend Contract Flows', () => {
  it('logs in customer using backend tokens, normalizes snake_case cart/order, checks out, and logs out with refreshToken', async () => {
    clearAccessToken();
    const product = {
      id: '11111111-1111-1111-1111-111111111101',
      name: 'Iced Latte',
      description: 'Espresso with cold milk',
      price: 85,
      available: true,
    };

    const backendCart = {
      id: 'cart-uuid-1',
      items: [
        {
          id: 'ci-1',
          product_id: product.id,
          variant_id: 'var-1',
          quantity: 2,
          product_name: 'Iced Latte',
          variant_name: 'ปกติ',
          available: true,
          unit_price: 85,
          option_ids: [],
        },
      ],
      total: 170,
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url === '/api/v1/auth/login' && method === 'POST') {
        return new Response(
          JSON.stringify({
            accessToken: 'a_cust_access',
            refreshToken: 'r_cust_refresh',
            tokenType: 'Bearer',
            expiresIn: 900,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/v1/auth/logout' && method === 'POST') {
        return new Response(null, { status: 204 });
      }

      if (url.startsWith('/api/v1/cart') && method === 'GET') {
        return new Response(JSON.stringify(backendCart), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (
        url.startsWith('/api/v1/staff/orders') ||
        url === '/api/v1/admin/ingredients' ||
        url.startsWith('/api/v1/owner/audit-logs')
      ) {
        return new Response(
          JSON.stringify({ code: 'FORBIDDEN', message: 'ไม่มีสิทธิ์ดำเนินการ' }),
          { status: 403, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.startsWith('/api/v1/products?')) {
        return new Response(
          JSON.stringify({ content: [product], page: 0, size: 20, totalElements: 1 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/v1/orders' && method === 'POST') {
        return new Response(
          JSON.stringify({
            id: 'order-uuid-1',
            order_number: 'BS-000001',
            status: 'PENDING_PAYMENT',
            total: 170,
            created_at: '2026-12-16T14:00:00Z',
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/v1/orders/order-uuid-1/payments/mock' && method === 'POST') {
        return new Response(
          JSON.stringify({
            id: 'pay-1',
            amount: 170,
            status: 'PAID',
            paid_at: '2026-12-16T14:00:05Z',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/v1/orders/order-uuid-1' && method === 'GET') {
        return new Response(
          JSON.stringify({
            id: 'order-uuid-1',
            order_number: 'BS-000001',
            status: 'CONFIRMED',
            total: 170,
            created_at: '2026-12-16T14:00:00Z',
            items: [
              {
                id: 'oi-1',
                product_name: 'Iced Latte',
                variant_name: 'ปกติ',
                quantity: 2,
                unit_price: 85,
                options: [],
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.startsWith('/api/v1/orders?') && method === 'GET') {
        return new Response(
          JSON.stringify([
            {
              id: 'order-uuid-1',
              order_number: 'BS-000001',
              status: 'CONFIRMED',
              total: 170,
              created_at: '2026-12-16T14:00:00Z',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(JSON.stringify({ code: 'NOT_FOUND', message: 'Not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const user = userEvent.setup();
    renderApp(['/login']);

    await user.type(screen.getByLabelText('อีเมล'), 'cust@brewspace.test');
    await user.type(screen.getByLabelText('รหัสผ่าน'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }));

    expect(await screen.findByText('Iced Latte')).toBeInTheDocument();
    expect(getAccessToken()).toBe('a_cust_access');
    expect(getRefreshToken()).toBe('r_cust_refresh');

    const mainNav = screen.getByRole('navigation', { name: 'เมนูหลัก' });
    await user.click(within(mainNav).getByRole('link', { name: 'ตะกร้า' }));
    expect(await screen.findByText('ตะกร้าสินค้าของคุณ')).toBeInTheDocument();
    expect(screen.getAllByText('฿170.00').length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: 'ไปหน้าชำระเงิน' }));
    expect(await screen.findByText('ยืนยันคำสั่งซื้อและชำระเงิน')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /ยืนยันสั่งซื้อและชำระเงิน/ })
    );

    expect(await screen.findByRole('heading', { name: 'BS-000001' })).toBeInTheDocument();
    expect(screen.getByText('ยืนยันออเดอร์แล้ว')).toBeInTheDocument();

    const orderPostCall = fetchMock.mock.calls.find(
      ([url, init]) => url === '/api/v1/orders' && init?.method === 'POST'
    );
    expect(orderPostCall).toBeDefined();
    expect((orderPostCall?.[1]?.headers as Record<string, string>)['Idempotency-Key']).toBeTruthy();
    expect(JSON.parse(String(orderPostCall?.[1]?.body))).toEqual({
      pickupType: 'ASAP',
      cartId: 'cart-uuid-1',
      note: '',
    });

    await user.click(screen.getByRole('link', { name: '← ประวัติออเดอร์' }));
    expect(await screen.findByText('BS-000001')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'ออกจากระบบ' }));
    expect(await screen.findByText('เข้าสู่ระบบ BrewSpace')).toBeInTheDocument();

    const logoutCall = fetchMock.mock.calls.find(
      ([url, init]) => url === '/api/v1/auth/logout' && init?.method === 'POST'
    );
    expect(logoutCall?.[1]?.body).toBe(
      JSON.stringify({ refreshToken: 'r_cust_refresh' })
    );
  });

  it('supports barista queue array response, admin snake_case ingredients, and owner sales/audit reports', async () => {
    clearAccessToken();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url === '/api/v1/auth/login' && method === 'POST') {
        return new Response(
          JSON.stringify({
            accessToken: 'a_super_access',
            refreshToken: 'r_super_refresh',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/v1/cart') {
        return new Response(JSON.stringify({ code: 'FORBIDDEN' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url === '/api/v1/staff/orders/o-10/status' && method === 'PATCH') {
        return new Response(
          JSON.stringify({
            id: 'o-10',
            order_number: 'BS-000010',
            status: 'PREPARING',
            total: 85,
            created_at: '2026-12-16T14:00:00Z',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.startsWith('/api/v1/staff/orders') && method === 'GET') {
        return new Response(
          JSON.stringify([
            {
              id: 'o-10',
              order_number: 'BS-000010',
              status: 'CONFIRMED',
              total: 85,
              created_at: '2026-12-16T14:00:00Z',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.startsWith('/api/v1/products?')) {
        return new Response(
          JSON.stringify({ content: [], page: 0, size: 50, totalElements: 0 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url === '/api/v1/admin/ingredients') {
        return new Response(
          JSON.stringify([
            {
              id: 'ing-1',
              name: 'Coffee Beans',
              unit: 'g',
              on_hand: 500,
              reserved: 20,
              available: 480,
              unit_cost: 1.2,
              low_stock_threshold: 100,
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.startsWith('/api/v1/owner/reports/sales?')) {
        return new Response(
          JSON.stringify({
            completed_orders: 12,
            gross_sales: 1020,
            net_sales: 935,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.startsWith('/api/v1/owner/audit-logs?')) {
        return new Response(
          JSON.stringify([
            {
              id: 1,
              actor_id: 'admin-1',
              action: 'CREATE',
              entity_type: 'product',
              entity_id: 'p-1',
              created_at: '2026-12-16T14:00:00Z',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(JSON.stringify({}), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const user = userEvent.setup();
    renderApp(['/login']);

    await user.type(screen.getByLabelText('อีเมล'), 'admin@brewspace.test');
    await user.type(screen.getByLabelText('รหัสผ่าน'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }));

    expect(await screen.findByText('ระบบจัดการร้าน BrewSpace (Admin)')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'วัตถุดิบและสต็อก' }));
    expect(await screen.findByText('Coffee Beans')).toBeInTheDocument();
    expect(screen.getByText('500 g')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'คิวบาริสต้า' }));
    expect(await screen.findByText('BS-000010')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'เริ่มจัดเตรียม' }));
    expect(await screen.findByRole('button', { name: 'พร้อมรับแล้ว' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'รายงานเจ้าของร้าน' }));
    expect(await screen.findByText('12 ออเดอร์')).toBeInTheDocument();
    expect(screen.getByText('฿935.00')).toBeInTheDocument();
    expect(screen.getByText('CREATE')).toBeInTheDocument();
  });

  it('denies customer access to /staff with 403 UI guard', async () => {
    clearAccessToken();
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url === '/api/v1/auth/login') {
        return new Response(
          JSON.stringify({ accessToken: 'a_c2', refreshToken: 'r_c2' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url === '/api/v1/cart') {
        return new Response(JSON.stringify({ id: 'c-2', items: [], total: 0 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ code: 'FORBIDDEN' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const user = userEvent.setup();
    renderApp(['/staff']);

    await user.type(screen.getByLabelText('อีเมล'), 'c2@brewspace.test');
    await user.type(screen.getByLabelText('รหัสผ่าน'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }));

    expect(await screen.findByText('คุณไม่มีสิทธิ์เข้าถึงหน้านี้')).toBeInTheDocument();
  });
});
