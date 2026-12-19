import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../features/auth/AuthContext';
import { Layout } from '../app/Layout';
import { setAccessToken } from '../lib/auth/tokenStore';
import { ProductDetailPage } from '../pages/ProductDetailPage';

function renderDetail(id: string) {
  return render(
    <AuthProvider>
      <MemoryRouter
        initialEntries={[`/menu/${id}`]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <Layout>
          <Routes>
            <Route path="/menu/:id" element={<ProductDetailPage />} />
            <Route path="/menu" element={<div>Menu List Target</div>} />
            <Route path="/login" element={<div>Login Page Target</div>} />
            <Route path="/cart" element={<div>Cart Page Target</div>} />
          </Routes>
        </Layout>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('ProductDetailPage', () => {
  it('shows loading skeleton, renders product details, and redirects guest to login on add-to-cart', async () => {
    setAccessToken(null);
    const product = {
      id: '11111111-1111-1111-1111-111111111111',
      name: 'Dirty Coffee',
      description: 'Chilled milk topped with ristretto shot',
      price: 110,
      available: true,
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(product), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    renderDetail(product.id);

    expect(screen.getByText('กำลังโหลดรายละเอียดสินค้า...')).toBeInTheDocument();

    expect(await screen.findByRole('heading', { name: 'Dirty Coffee' })).toBeInTheDocument();
    expect(screen.getByText('฿110.00')).toBeInTheDocument();
    expect(screen.getByText('พร้อมสั่ง')).toBeInTheDocument();
    expect(screen.getByText(product.description)).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /เพิ่มลงตะกร้า/ }));
    expect(await screen.findByText('Login Page Target')).toBeInTheDocument();
  });

  it('renders 404 product not found state with code and traceId', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          code: 'PRODUCT_NOT_FOUND',
          message: 'ไม่พบเมนูรหัสนี้',
          fieldErrors: null,
          traceId: 'trace-missing-99',
        }),
        { status: 404, headers: { 'Content-Type': 'application/json' } }
      )
    );

    renderDetail('99999999-9999-9999-9999-999999999999');

    expect(await screen.findByRole('heading', { name: 'ไม่พบเมนูรหัสนี้' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('PRODUCT_NOT_FOUND');
    expect(screen.getByRole('alert')).toHaveTextContent('trace-missing-99');

    const user = userEvent.setup();
    await user.click(screen.getByRole('link', { name: 'กลับไปหน้าเมนูทั้งหมด' }));
    expect(await screen.findByText('Menu List Target')).toBeInTheDocument();
  });

  it('allows retry on transient error and disables cart button for unavailable item', async () => {
    const product = {
      id: '44444444-4444-4444-4444-444444444444',
      name: 'Cold Brew',
      description: 'Slow steeped 16 hours',
      price: 90,
      available: false,
    };

    vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new TypeError('Network failure'))
      .mockResolvedValueOnce(
        new Response(JSON.stringify(product), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    renderDetail(product.id);

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'กลับหน้าเมนู' })).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'ลองโหลดใหม่' }));

    expect(await screen.findByRole('heading', { name: 'Cold Brew' })).toBeInTheDocument();
    expect(screen.getByText('สินค้าหมดชั่วคราว')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'สินค้าหมดชั่วคราว — ไม่สามารถสั่งได้' })
    ).toBeDisabled();
  });

  it('renders SKU, category, ingredients, allergens, size price delta, and 0-100% sweetness options', async () => {
    setAccessToken('token-1');
    const thaiTea = {
      id: 'b0ea0000-0000-4000-8000-000000000007',
      sku: 'TE003',
      name: 'ชาไทยเย็น',
      categoryName: 'ชา',
      description: 'ชาไทยชงเข้ม หอมชา รสนุ่มจากนม',
      ingredients: 'ชาไทย นมข้นหวาน นมสด น้ำแข็ง',
      allergens: 'มีนม',
      price: 65,
      available: true,
      variants: [
        { id: 'v-reg', name: 'ปกติ 450 มล.', price: 65, available: true },
        { id: 'v-lg', name: 'ใหญ่ 650 มล.', price: 80, available: true },
      ],
      optionGroups: [
        {
          id: 'og-sweet',
          name: 'ความหวาน',
          minChoices: 0,
          maxChoices: 1,
          values: [
            { id: 's-0', name: '0%', extraPrice: 0 },
            { id: 's-25', name: '25%', extraPrice: 0 },
            { id: 's-50', name: '50%', extraPrice: 0 },
            { id: 's-75', name: '75%', extraPrice: 0 },
            { id: 's-100', name: '100%', extraPrice: 0 },
          ],
        },
        {
          id: 'og-top',
          name: 'ท็อปปิง',
          minChoices: 0,
          maxChoices: 1,
          values: [{ id: 't-boba', name: 'เพิ่มไข่มุก', extraPrice: 10 }],
        },
      ],
    };

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(thaiTea), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    renderDetail(thaiTea.id);

    expect(await screen.findByRole('heading', { name: 'ชาไทยเย็น' })).toBeInTheDocument();
    expect(screen.getByText('รหัสสินค้า TE003')).toBeInTheDocument();
    expect(screen.getByText('หมวดชา')).toBeInTheDocument();
    expect(screen.getByText('ชาไทย นมข้นหวาน นมสด น้ำแข็ง')).toBeInTheDocument();
    expect(screen.getByText('มีนม')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ใหญ่ 650 มล\. \(฿80\.00\) \(\+฿15\.00\)/ })).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /ใหญ่ 650 มล\./ }));
    await user.click(screen.getByRole('button', { name: '25%' }));
    await user.click(screen.getByRole('button', { name: /เพิ่มไข่มุก/ }));

    expect(screen.getByRole('button', { name: /เพิ่มลงตะกร้า · ฿90\.00/ })).toBeInTheDocument();
  });
});
