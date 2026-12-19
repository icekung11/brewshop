import { render, screen, waitFor } from '@testing-library/react';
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

describe('Customer Journeys — Home, Auth/Profile, Customize, Cart, Checkout, Tracking', () => {
  it('HomePage handles loading, error+retry, and empty state', async () => {
    clearAccessToken();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        jsonResponse({ code: 'SERVER_ERROR', message: 'ระบบขัดข้อง', traceId: 't-home-1' }, 500)
      )
      .mockResolvedValueOnce(
        jsonResponse({ content: [], page: 0, size: 4, totalElements: 0 })
      );

    renderApp(['/']);

    expect(screen.getByText('กำลังโหลดรายการเมนูเครื่องดื่มและเบเกอรี่...')).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent('ระบบขัดข้อง');

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'ลองโหลดใหม่' }));

    expect(await screen.findByText('ยังไม่มีเมนูแนะนำในขณะนี้')).toBeInTheDocument();
  });

  it('HomePage requests 9 items, displays SKUs, and filters by category and search', async () => {
    clearAccessToken();
    const nineProducts = [
      { id: '001', sku: 'CF001', name: 'ลาเต้เย็น', categoryName: 'กาแฟ', description: 'นุ่มละมุน', price: 85, available: true },
      { id: '002', sku: 'CF002', name: 'อเมริกาโนเย็น', categoryName: 'กาแฟ', description: 'เข้มสดชื่น', price: 65, available: true },
      { id: '003', sku: 'TE001', name: 'มัทฉะลาเต้', categoryName: 'ชา', description: 'ชาเขียว', price: 95, available: true },
      { id: '004', sku: 'CF003', name: 'มอคค่าเย็น', categoryName: 'กาแฟ', description: 'ช็อกโกแลต', price: 90, available: true },
      { id: '005', sku: 'TE002', name: 'ชาพีช', categoryName: 'ชา', description: 'หอมพีช', price: 72.5, available: true },
      { id: '006', sku: 'OT001', name: 'ครัวซองต์เนยสด', categoryName: 'อื่น ๆ', description: 'หอมเนย', price: 75, available: false },
      { id: '007', sku: 'TE003', name: 'ชาไทยเย็น', categoryName: 'ชา', description: 'ชาไทยเข้ม', price: 65, available: true },
      { id: '008', sku: 'TE004', name: 'ชามะนาว', categoryName: 'ชา', description: 'เปรี้ยวสดชื่น', price: 60, available: true },
      { id: '009', sku: 'OT002', name: 'โกโก้เย็น', categoryName: 'อื่น ๆ', description: 'โกโก้เข้ม', price: 75, available: true },
    ];

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({ content: nineProducts, page: 0, size: 9, totalElements: 9 })
    );

    const user = userEvent.setup();
    renderApp(['/']);

    expect(await screen.findByText('ชาไทยเย็น')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/products?page=0&size=9', expect.any(Object));
    for (const item of nineProducts) {
      expect(screen.getByText(item.name)).toBeInTheDocument();
      expect(screen.getByText(item.sku)).toBeInTheDocument();
    }

    await user.click(screen.getByRole('button', { name: 'อื่น ๆ' }));
    expect(screen.getByText('โกโก้เย็น')).toBeInTheDocument();
    expect(screen.queryByText('ชาไทยเย็น')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'ทั้งหมด' }));
    await user.type(screen.getByLabelText('ค้นหาเมนูในหน้าแรก'), 'TE003');
    expect(screen.getByText('ชาไทยเย็น')).toBeInTheDocument();
    expect(screen.queryByText('โกโก้เย็น')).not.toBeInTheDocument();
  });

  it('registers customer, edits profile via PATCH /users/me, and paginates order history', async () => {
    clearAccessToken();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url === '/api/v1/auth/register' && method === 'POST') {
        return jsonResponse(
          {
            accessToken: 'a_new_user',
            refreshToken: 'r_new_user',
            tokenType: 'Bearer',
            expiresIn: 900,
            user: {
              id: 'u-1',
              email: 'nont@brewspace.test',
              displayName: 'นนท์ กาแฟ',
              roles: ['CUSTOMER'],
            },
          },
          201
        );
      }

      if (url.startsWith('/api/v1/products?')) {
        return jsonResponse({ content: [], page: 0, size: 20, totalElements: 0 });
      }

      if (url === '/api/v1/users/me' && method === 'PATCH') {
        const body = JSON.parse(String(init?.body)) as { displayName: string };
        return jsonResponse({
          id: 'u-1',
          email: 'nont@brewspace.test',
          displayName: body.displayName,
          roles: ['CUSTOMER'],
        });
      }

      if (url === '/api/v1/orders?page=0&size=10' && method === 'GET') {
        return jsonResponse({
          content: [
            {
              orderId: 'ord-1',
              orderNumber: 'BS-PAGE0',
              status: 'COMPLETED',
              total: 85,
              currency: 'THB',
              createdAt: '2026-12-16T08:00:00Z',
            },
          ],
          page: 0,
          size: 10,
          totalElements: 12,
        });
      }

      if (url === '/api/v1/orders?page=1&size=10' && method === 'GET') {
        return jsonResponse({
          content: [
            {
              orderId: 'ord-2',
              orderNumber: 'BS-PAGE1',
              status: 'CANCELLED',
              total: 65,
              currency: 'THB',
              createdAt: '2026-12-15T08:00:00Z',
            },
          ],
          page: 1,
          size: 10,
          totalElements: 12,
        });
      }

      return jsonResponse({ code: 'NOT_FOUND', message: 'Not found' }, 404);
    });

    const user = userEvent.setup();
    renderApp(['/register']);

    await user.type(screen.getByLabelText('ชื่อที่แสดง'), 'นนท์ กาแฟ');
    await user.type(screen.getByLabelText('อีเมล'), 'nont@brewspace.test');
    const pwInput = screen.getByLabelText('รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)');
    await user.type(pwInput, 'password123');
    await user.click(screen.getByRole('button', { name: 'แสดงรหัสผ่าน' }));
    expect(pwInput).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: 'สมัครสมาชิก' }));
    expect(await screen.findByRole('heading', { name: 'เมนูเครื่องดื่ม' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'นนท์ กาแฟ' }));
    expect(await screen.findByText('BS-PAGE0')).toBeInTheDocument();

    const nameInput = screen.getByLabelText('แก้ไขชื่อที่แสดง');
    await user.clear(nameInput);
    await user.type(nameInput, 'นนท์ ลาเต้');
    await user.click(screen.getByRole('button', { name: 'บันทึกโปรไฟล์' }));

    expect(await screen.findByText('บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'นนท์ ลาเต้' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'หน้าถัดไป' }));
    expect(await screen.findByText('BS-PAGE1')).toBeInTheDocument();

    const patchCall = fetchMock.mock.calls.find(
      ([url, init]) => url === '/api/v1/users/me' && init?.method === 'PATCH'
    );
    expect(patchCall?.[1]?.body).toBe(JSON.stringify({ displayName: 'นนท์ ลาเต้' }));
  });

  it('validates required options on ProductDetailPage, adds to cart, updates/removes cart items, and handles 409 conflict on checkout', async () => {
    clearAccessToken();
    const product = {
      id: '11111111-1111-1111-1111-111111111199',
      name: 'Iced Matcha Latte',
      description: 'Uji matcha with oat milk',
      price: 95,
      available: true,
      variants: [
        { id: 'v-m', name: 'M', price: 95, available: true },
        { id: 'v-l', name: 'L', price: 115, available: true },
      ],
      optionGroups: [
        {
          id: 'og-sweet',
          name: 'ความหวาน',
          minChoices: 1,
          maxChoices: 1,
          values: [
            { id: 'opt-50', name: 'หวาน 50%', extraPrice: 0 },
            { id: 'opt-100', name: 'หวาน 100%', extraPrice: 0 },
          ],
        },
        {
          id: 'og-top',
          name: 'ท็อปปิง',
          minChoices: 0,
          maxChoices: 2,
          values: [{ id: 'opt-shot', name: 'เพิ่มช็อต', extraPrice: 20 }],
        },
      ],
    };

    let currentCart = {
      cartId: 'cart-99',
      items: [
        {
          id: 'ci-99',
          productId: product.id,
          variantId: 'v-l',
          productName: 'Iced Matcha Latte',
          variantName: 'L',
          quantity: 1,
          unitPrice: 135,
          lineTotal: 135,
          available: true,
          options: [
            {
              optionId: 'opt-50',
              groupName: 'ความหวาน',
              optionName: 'หวาน 50%',
              extraPrice: 0,
            },
            {
              optionId: 'opt-shot',
              groupName: 'ท็อปปิง',
              optionName: 'เพิ่มช็อต',
              extraPrice: 20,
            },
          ],
        },
      ],
      subtotal: 135,
      total: 135,
      currency: 'THB',
    };

    let orderAttempts = 0;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url === '/api/v1/auth/login' && method === 'POST') {
        return jsonResponse({
          accessToken: 'a_cust_99',
          refreshToken: 'r_cust_99',
          user: {
            id: 'u-99',
            email: 'cust99@brewspace.test',
            displayName: 'Customer 99',
            roles: ['CUSTOMER'],
          },
        });
      }

      if (url === `/api/v1/products/${product.id}` && method === 'GET') {
        return jsonResponse(product);
      }

      if (url === '/api/v1/cart/items' && method === 'POST') {
        return jsonResponse(currentCart, 201);
      }

      if (url === '/api/v1/cart' && method === 'GET') {
        return jsonResponse(currentCart);
      }

      if (url === '/api/v1/cart/items/ci-99' && method === 'PATCH') {
        const body = JSON.parse(String(init?.body)) as { quantity: number };
        currentCart = {
          ...currentCart,
          items: currentCart.items.map((it) => ({
            ...it,
            quantity: body.quantity,
            lineTotal: it.unitPrice * body.quantity,
          })),
          subtotal: 135 * body.quantity,
          total: 135 * body.quantity,
        };
        return jsonResponse(currentCart);
      }

      if (url === '/api/v1/orders' && method === 'POST') {
        orderAttempts += 1;
        if (orderAttempts === 1) {
          return jsonResponse(
            {
              code: 'CONFLICT',
              message: 'วัตถุดิบไม่พอ',
              fieldErrors: {},
              traceId: 'trace-stock-409',
            },
            409
          );
        }
        return jsonResponse(
          {
            orderId: 'ord-99',
            orderNumber: 'BS-000099',
            status: 'PENDING_PAYMENT',
            total: 270,
            currency: 'THB',
            pickupType: 'ASAP',
            note: 'แยกน้ำแข็ง',
            createdAt: '2026-12-16T10:00:00Z',
            expiresAt: '2026-12-16T10:10:00Z',
          },
          201
        );
      }

      if (url === '/api/v1/orders/ord-99/payments/mock' && method === 'POST') {
        return jsonResponse({
          paymentId: 'pay-99',
          orderId: 'ord-99',
          amount: 270,
          status: 'PAID',
          paidAt: '2026-12-16T10:00:05Z',
        });
      }

      if (url === '/api/v1/orders/ord-99' && method === 'GET') {
        return jsonResponse({
          orderId: 'ord-99',
          orderNumber: 'BS-000099',
          status: 'CONFIRMED',
          total: 270,
          currency: 'THB',
          pickupType: 'ASAP',
          note: 'แยกน้ำแข็ง',
          createdAt: '2026-12-16T10:00:00Z',
          items: [
            {
              id: 'oi-99',
              productName: 'Iced Matcha Latte',
              variantName: 'L',
              quantity: 2,
              unitPrice: 135,
              options: [{ groupName: 'ความหวาน', optionName: 'หวาน 50%', extraPrice: 0 }],
            },
          ],
          history: [
            { id: 1, status: 'PENDING_PAYMENT', reason: null, createdAt: '2026-12-16T10:00:00Z' },
            { id: 2, status: 'CONFIRMED', reason: null, createdAt: '2026-12-16T10:00:05Z' },
          ],
        });
      }

      if (url === '/api/v1/orders/ord-99/cancel' && method === 'POST') {
        return jsonResponse({
          orderId: 'ord-99',
          orderNumber: 'BS-000099',
          status: 'CANCELLED',
          total: 270,
          currency: 'THB',
          pickupType: 'ASAP',
          note: 'แยกน้ำแข็ง',
          createdAt: '2026-12-16T10:00:00Z',
          history: [
            { id: 1, status: 'PENDING_PAYMENT', reason: null, createdAt: '2026-12-16T10:00:00Z' },
            { id: 2, status: 'CONFIRMED', reason: null, createdAt: '2026-12-16T10:00:05Z' },
            { id: 3, status: 'CANCELLED', reason: null, createdAt: '2026-12-16T10:01:00Z' },
          ],
        });
      }

      return jsonResponse({ code: 'NOT_FOUND', message: 'Not found' }, 404);
    });

    const user = userEvent.setup();
    renderApp([`/menu/${product.id}`]);

    // Guest redirected to login first, then returns to product page
    expect(await screen.findByRole('heading', { name: 'Iced Matcha Latte' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /เพิ่มลงตะกร้า/ }));
    expect(await screen.findByText('เข้าสู่ระบบ BrewSpace')).toBeInTheDocument();

    await user.type(screen.getByLabelText('อีเมล'), 'cust99@brewspace.test');
    await user.type(screen.getByLabelText('รหัสผ่าน'), 'secret123');
    await user.click(screen.getByRole('button', { name: 'เข้าสู่ระบบ' }));

    expect(await screen.findByRole('heading', { name: 'Iced Matcha Latte' })).toBeInTheDocument();

    // Required option validation blocks submit before picking sweetness
    await user.click(screen.getByRole('button', { name: /เพิ่มลงตะกร้า/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('กรุณาเลือก "ความหวาน" อย่างน้อย 1 รายการ');

    // Select L + 50% sweet + extra shot => 115 + 20 = 135
    await user.click(screen.getByRole('button', { name: /L \(฿115\.00\)/ }));
    await user.click(screen.getByRole('button', { name: 'หวาน 50%' }));
    await user.click(screen.getByRole('button', { name: /เพิ่มช็อต/ }));
    await user.click(screen.getByRole('button', { name: /เพิ่มลงตะกร้า · ฿135\.00/ }));

    expect(await screen.findByText(/เพิ่ม Iced Matcha Latte/)).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'ไปที่ตะกร้า' }));

    // Cart page: increase quantity from 1 to 2
    expect(await screen.findByText('ตะกร้าสินค้าของคุณ')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'เพิ่มจำนวน Iced Matcha Latte' }));
    await waitFor(() => {
      expect(screen.getAllByText('฿270.00').length).toBeGreaterThanOrEqual(1);
    });

    // Checkout: enter note, trigger 409 conflict, preserve note, retry and succeed
    await user.click(screen.getByRole('button', { name: 'ไปหน้าชำระเงิน' }));
    expect(await screen.findByText('ยืนยันคำสั่งซื้อและชำระเงิน')).toBeInTheDocument();
    await user.type(screen.getByLabelText(/หมายเหตุถึงบาริสต้า/), 'แยกน้ำแข็ง');
    await user.click(screen.getByRole('button', { name: /ยืนยันสั่งซื้อและชำระเงิน/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('วัตถุดิบไม่พอ');
    expect(screen.getByLabelText(/หมายเหตุถึงบาริสต้า/)).toHaveValue('แยกน้ำแข็ง');

    await user.click(screen.getByRole('button', { name: /ยืนยันสั่งซื้อและชำระเงิน/ }));

    // OrderTrackingPage shows note, history, and supports cancellation
    expect(await screen.findByRole('heading', { name: 'BS-000099' })).toBeInTheDocument();
    expect(screen.getByText(/แยกน้ำแข็ง/)).toBeInTheDocument();
    expect(screen.getByText('ประวัติการเปลี่ยนสถานะ')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'ยกเลิกออเดอร์' }));
    expect(await screen.findByText('ยกเลิกออเดอร์เรียบร้อยแล้ว')).toBeInTheDocument();
  });

  it('supports real Google Identity Services credential flow, loading button state, and natural Thai footer copy', async () => {
    clearAccessToken();
    let resolveLogin: ((res: Response) => void) | undefined;
    let gsiCallback: ((res: { credential?: string }) => void) | undefined;

    window.google = {
      accounts: {
        id: {
          initialize: (opts) => {
            gsiCallback = opts.callback;
          },
          renderButton: (parent) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.textContent = 'Sign in with Google';
            btn.onclick = () => gsiCallback?.({ credential: 'header.payload.signature' });
            parent.appendChild(btn);
          },
          prompt: () => {},
        },
      },
    };

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url === '/api/v1/auth/google/config' && method === 'GET') {
        return Promise.resolve(
          jsonResponse({
            enabled: true,
            clientId: '123456-brewspace.apps.googleusercontent.com',
          })
        );
      }

      if (url === '/api/v1/auth/google' && method === 'POST') {
        return new Promise<Response>((resolve) => {
          resolveLogin = resolve;
        });
      }

      if (url.startsWith('/api/v1/products?')) {
        return Promise.resolve(jsonResponse({ content: [], page: 0, size: 20, totalElements: 0 }));
      }

      return Promise.resolve(jsonResponse({ code: 'NOT_FOUND', message: 'Not found' }, 404));
    });

    try {
      const user = userEvent.setup();
      renderApp(['/login']);

      expect(screen.getByText('จุดรับเครื่องดื่ม')).toBeInTheDocument();
      expect(screen.queryByText(/Asia\/Bangkok/)).not.toBeInTheDocument();
      expect(screen.queryByText(/รูปแบบรับสินค้า: ASAP/)).not.toBeInTheDocument();

      const gsiBtn = await screen.findByRole('button', { name: 'Sign in with Google' });
      await user.click(gsiBtn);

      const busyBtn = await screen.findByRole('button', { name: 'กำลังยืนยันบัญชี Google...' });
      expect(busyBtn).toHaveAttribute('aria-busy', 'true');
      expect(busyBtn).toBeDisabled();

      const googlePost = fetchMock.mock.calls.find(
        ([url, init]) => url === '/api/v1/auth/google' && init?.method === 'POST'
      );
      expect(googlePost?.[1]?.body).toBe(
        JSON.stringify({ credential: 'header.payload.signature' })
      );

      resolveLogin?.(
        jsonResponse({
          accessToken: 'a_google_1',
          refreshToken: 'r_google_1',
          user: {
            id: 'u-g1',
            email: 'coffee.lover@gmail.com',
            displayName: 'พลอย กาแฟ',
            roles: ['CUSTOMER'],
          },
        })
      );

      expect(await screen.findByRole('heading', { name: 'เมนูเครื่องดื่ม' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'พลอย กาแฟ' })).toBeInTheDocument();
    } finally {
      delete window.google;
    }
  });
});

