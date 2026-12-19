import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../app/App';
import { AuthProvider } from '../features/auth/AuthContext';
import { clearAccessToken } from '../lib/auth/tokenStore';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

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

describe('Role Portals — Barista Queue, Admin Products/Inventory, Owner Reports/Audit', () => {
  it('supports Barista queue empty state, options display, safe order cancellation, and RBAC denial for /admin', async () => {
    clearAccessToken();
    let queueCalls = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url === '/api/v1/auth/login' && method === 'POST') {
        return jsonResponse({
          accessToken: 'a_barista',
          refreshToken: 'r_barista',
          user: {
            id: 'u-b',
            email: 'barista@brewspace.test',
            displayName: 'Barista One',
            roles: ['BARISTA'],
          },
        });
      }

      if (url.startsWith('/api/v1/staff/orders') && method === 'GET') {
        queueCalls += 1;
        if (queueCalls === 1) {
          return jsonResponse({ content: [], page: 0, size: 50, totalElements: 0 });
        }
        return jsonResponse({
          content: [
            {
              orderId: 'ord-b1',
              orderNumber: 'BS-QUEUE-1',
              status: 'CONFIRMED',
              total: 115,
              currency: 'THB',
              createdAt: '2026-12-16T09:00:00Z',
              note: 'ไม่ใส่น้ำตาล',
              items: [
                {
                  id: 'oi-b1',
                  productName: 'Iced Latte',
                  variantName: 'ปกติ',
                  quantity: 1,
                  unitPrice: 115,
                  options: [{ groupName: 'ความหวาน', optionName: 'หวาน 0%', extraPrice: 0 }],
                },
              ],
            },
          ],
          page: 0,
          size: 50,
          totalElements: 1,
        });
      }

      if (url === '/api/v1/orders/ord-b1/cancel' && method === 'POST') {
        return jsonResponse({
          orderId: 'ord-b1',
          orderNumber: 'BS-QUEUE-1',
          status: 'CANCELLED',
          total: 115,
          currency: 'THB',
          createdAt: '2026-12-16T09:00:00Z',
        });
      }

      return jsonResponse({ code: 'FORBIDDEN', message: 'ไม่มีสิทธิ์' }, 403);
    });

    const user = userEvent.setup();
    renderApp(['/login']);

    await user.type(screen.getByLabelText('อีเมล'), 'barista@brewspace.test');
    await user.type(screen.getByLabelText('รหัสผ่าน'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }));

    // Empty queue initially; Barista sees only Barista navigation (no customer links/cart)
    expect(await screen.findByText('ยังไม่มีออเดอร์ค้างในคิวขณะนี้')).toBeInTheDocument();
    const baristaNav = screen.getByRole('navigation', { name: 'เมนูหลัก' });
    expect(within(baristaNav).queryByRole('link', { name: 'ตะกร้า' })).not.toBeInTheDocument();
    expect(within(baristaNav).queryByRole('link', { name: 'เมนูเครื่องดื่ม' })).not.toBeInTheDocument();
    expect(within(baristaNav).queryByRole('link', { name: 'จัดการร้าน' })).not.toBeInTheDocument();
    expect(screen.queryByText('จุดรับเครื่องดื่ม')).not.toBeInTheDocument();

    // Refresh loads active order with option and note
    await user.click(screen.getAllByRole('button', { name: 'รีเฟรชคิว' })[0]);
    expect(await screen.findByText('BS-QUEUE-1')).toBeInTheDocument();
    expect(screen.getByText('หวาน 0%')).toBeInTheDocument();
    expect(screen.getByText(/ไม่ใส่น้ำตาล/)).toBeInTheDocument();

    // Two-step safe cancel
    await user.click(screen.getByRole('button', { name: 'ยกเลิกออเดอร์' }));
    await user.click(screen.getByRole('button', { name: 'ยืนยันยกเลิกออเดอร์' }));

    expect(await screen.findByText('ยังไม่มีออเดอร์ค้างในคิวขณะนี้')).toBeInTheDocument();
  });

  it('Admin edits products, creates/adjusts inventory with validation, and does not re-fetch ingredients on dropdown change', async () => {
    clearAccessToken();
    let ingredientFetchCount = 0;

    let products = [
      {
        id: 'p-1',
        name: 'Americano',
        description: 'Black coffee',
        price: 65,
        available: true,
      },
    ];

    let ingredients = [
      {
        id: 'ing-1',
        name: 'Coffee Beans',
        unit: 'g',
        onHand: 500,
        reserved: 50,
        available: 450,
        unitCost: 1.5,
        lowStockThreshold: 100,
      },
      {
        id: 'ing-2',
        name: 'Fresh Milk',
        unit: 'ml',
        onHand: 80,
        reserved: 0,
        available: 80,
        unitCost: 0.08,
        lowStockThreshold: 200,
      },
    ];

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url === '/api/v1/auth/login' && method === 'POST') {
        return jsonResponse({
          accessToken: 'a_admin',
          refreshToken: 'r_admin',
          user: {
            id: 'u-a',
            email: 'admin@brewspace.test',
            displayName: 'Store Admin',
            roles: ['ADMIN'],
          },
        });
      }

      if (url.startsWith('/api/v1/products?') && method === 'GET') {
        return jsonResponse({
          content: products,
          page: 0,
          size: 20,
          totalElements: products.length,
        });
      }

      if (url === '/api/v1/admin/products/p-1' && method === 'PATCH') {
        const patch = JSON.parse(String(init?.body)) as Partial<(typeof products)[0]>;
        products = products.map((p) => (p.id === 'p-1' ? { ...p, ...patch } : p));
        return jsonResponse(products[0]);
      }

      if (url === '/api/v1/admin/ingredients' && method === 'GET') {
        ingredientFetchCount += 1;
        return jsonResponse(ingredients);
      }

      if (url === '/api/v1/admin/inventory/adjustments' && method === 'POST') {
        const body = JSON.parse(String(init?.body)) as {
          ingredientId: string;
          amount: number;
        };
        ingredients = ingredients.map((ing) =>
          ing.id === body.ingredientId
            ? {
                ...ing,
                onHand: ing.onHand + body.amount,
                available: ing.available + body.amount,
              }
            : ing
        );
        return jsonResponse(
          ingredients.find((ing) => ing.id === body.ingredientId),
          201
        );
      }

      return jsonResponse({ code: 'NOT_FOUND', message: 'Not found' }, 404);
    });

    const user = userEvent.setup();
    renderApp(['/login']);

    await user.type(screen.getByLabelText('อีเมล'), 'admin@brewspace.test');
    await user.type(screen.getByLabelText('รหัสผ่าน'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }));

    expect(await screen.findByText('Americano')).toBeInTheDocument();

    // Edit existing product inline (price + ingredients + allergens)
    await user.click(screen.getByRole('button', { name: 'แก้ไข' }));
    const editPrice = screen.getByLabelText('แก้ไขราคาเมนู');
    await user.clear(editPrice);
    await user.type(editPrice, '75');
    const editIngredients = screen.getByLabelText('แก้ไขส่วนผสมเมนู');
    await user.clear(editIngredients);
    await user.type(editIngredients, 'เอสเปรสโซ 2 ช็อต น้ำแร่ น้ำแข็ง');
    const editAllergens = screen.getByLabelText('แก้ไขสารก่อภูมิแพ้เมนู');
    await user.clear(editAllergens);
    await user.type(editAllergens, 'ไม่มีสารก่อภูมิแพ้หลัก');
    await user.click(screen.getByRole('button', { name: 'บันทึก' }));

    expect(await screen.findByText('฿75.00')).toBeInTheDocument();
    expect(screen.getByText('เอสเปรสโซ 2 ช็อต น้ำแร่ น้ำแข็ง')).toBeInTheDocument();
    expect(screen.getByText('ไม่มีสารก่อภูมิแพ้หลัก')).toBeInTheDocument();

    // Switch to Inventory tab
    await user.click(screen.getByRole('tab', { name: 'วัตถุดิบและสต็อก' }));
    expect(await screen.findByText('Coffee Beans')).toBeInTheDocument();
    expect(screen.getByText('Fresh Milk')).toBeInTheDocument();
    expect(ingredientFetchCount).toBe(1);

    // Changing ingredient select must NOT trigger re-fetch
    await user.selectOptions(screen.getByLabelText('เลือกวัตถุดิบ'), 'ing-2');
    expect(ingredientFetchCount).toBe(1);

    // Negative RECEIVE should be rejected client-side
    const amountInput = screen.getByLabelText('จำนวน');
    await user.clear(amountInput);
    await user.type(amountInput, '-50');
    await user.click(screen.getByRole('button', { name: 'บันทึกสต็อก' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'การรับเข้า (RECEIVE) ต้องระบุจำนวนมากกว่า 0'
    );

    // Valid RECEIVE updates ingredient row
    await user.clear(amountInput);
    await user.type(amountInput, '300');
    await user.click(screen.getByRole('button', { name: 'บันทึกสต็อก' }));
    expect(await screen.findByRole('status')).toHaveTextContent('พร้อมใช้ 380 ml');

    expect(
      fetchMock.mock.calls.some(
        ([url, init]) => url === '/api/v1/admin/products/p-1' && init?.method === 'PATCH'
      )
    ).toBe(true);
  });

  it('Owner views topMenus, lowStockIngredients, formatted JSON audit details, pagination, and date range validation', async () => {
    clearAccessToken();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url === '/api/v1/auth/login' && method === 'POST') {
        return jsonResponse({
          accessToken: 'a_owner',
          refreshToken: 'r_owner',
          user: {
            id: 'u-o',
            email: 'owner@brewspace.test',
            displayName: 'Shop Owner',
            roles: ['OWNER'],
          },
        });
      }

      if (url.startsWith('/api/v1/owner/reports/sales?')) {
        return jsonResponse({
          orderCount: 18,
          grossSales: 1800,
          totalSales: 1710,
          topMenus: [
            { productName: 'Iced Latte', quantity: 12, revenue: 1020 },
            { productName: 'Matcha Tonic', quantity: 6, revenue: 570 },
          ],
          content: [
            { productName: 'Iced Latte', quantity: 12, revenue: 1020 },
            { productName: 'Matcha Tonic', quantity: 6, revenue: 570 },
          ],
          page: 0,
          size: 10,
          totalElements: 2,
          lowStockIngredients: [
            {
              id: 'ing-low-1',
              name: 'Oat Milk',
              unit: 'ml',
              onHand: 150,
              reserved: 0,
              available: 150,
              unitCost: 0.12,
              lowStockThreshold: 500,
            },
          ],
        });
      }

      if (url === '/api/v1/owner/audit-logs?page=0&size=20') {
        return jsonResponse({
          content: [
            {
              id: 101,
              actorId: 'admin-1',
              action: 'UPDATE',
              entityType: 'product',
              entityId: 'p-1',
              details: { price: 75 },
              createdAt: '2026-12-16T11:00:00Z',
            },
            {
              id: 100,
              actorId: 'admin-1',
              action: 'CREATE',
              entityType: 'ingredient',
              entityId: 'ing-1',
              details: {},
              createdAt: '2026-12-16T10:00:00Z',
            },
          ],
          page: 0,
          size: 20,
          totalElements: 25,
        });
      }

      if (url === '/api/v1/owner/audit-logs?page=1&size=20') {
        return jsonResponse({
          content: [
            {
              id: 80,
              actorId: 'admin-1',
              action: 'RECEIVE',
              entityType: 'ingredient',
              entityId: 'ing-2',
              details: {},
              createdAt: '2026-12-15T10:00:00Z',
            },
          ],
          page: 1,
          size: 20,
          totalElements: 25,
        });
      }

      return jsonResponse({ code: 'NOT_FOUND', message: 'Not found' }, 404);
    });

    const user = userEvent.setup();
    renderApp(['/login']);

    await user.type(screen.getByLabelText('อีเมล'), 'owner@brewspace.test');
    await user.type(screen.getByLabelText('รหัสผ่าน'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }));

    expect(await screen.findByText('18 ออเดอร์')).toBeInTheDocument();
    const ownerNav = screen.getByRole('navigation', { name: 'เมนูหลัก' });
    expect(within(ownerNav).queryByRole('link', { name: 'ตะกร้า' })).not.toBeInTheDocument();
    expect(within(ownerNav).queryByRole('link', { name: 'เมนูเครื่องดื่ม' })).not.toBeInTheDocument();
    expect(within(ownerNav).queryByRole('link', { name: 'คิวบาริสต้า' })).not.toBeInTheDocument();
    expect(within(ownerNav).queryByRole('link', { name: 'จัดการร้าน' })).not.toBeInTheDocument();
    expect(screen.getByText('฿1,710.00')).toBeInTheDocument();
    expect(screen.getByText('Iced Latte')).toBeInTheDocument();
    expect(screen.getByText('฿1,020.00')).toBeInTheDocument();
    expect(screen.getByText('Oat Milk')).toBeInTheDocument();

    // JSON object details serialized cleanly, never [object Object]
    expect(screen.getByText('{"price":75}')).toBeInTheDocument();
    expect(screen.queryByText('[object Object]')).not.toBeInTheDocument();

    // Audit pagination
    const auditNav = screen.getByRole('navigation', { name: 'เปลี่ยนหน้า Audit Logs' });
    await user.click(within(auditNav).getByRole('button', { name: 'หน้าถัดไป' }));
    expect(await screen.findByText('RECEIVE')).toBeInTheDocument();

    // Invalid date range validation
    const fromInput = screen.getByLabelText('ตั้งแต่วันที่');
    const toInput = screen.getByLabelText('ถึงวันที่');
    await user.clear(fromInput);
    await user.type(fromInput, '2026-12-20');
    await user.clear(toInput);
    await user.type(toInput, '2026-12-10');
    await user.click(screen.getByRole('button', { name: 'ดึงรายงาน' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด'
    );
  });
});
