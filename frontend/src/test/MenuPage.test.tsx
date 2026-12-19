import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { MenuPage } from '../pages/MenuPage';

function renderMenu(initialEntry = '/menu') {
  return render(
    <MemoryRouter
      initialEntries={[initialEntry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/menu" element={<MenuPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('MenuPage', () => {
  it('shows loading skeleton then renders products, search, 3-chip filter, and pagination', async () => {
    const page0 = {
      content: [
        {
          id: '11111111-1111-1111-1111-111111111111',
          name: 'Iced Latte',
          categoryName: 'กาแฟ',
          sku: 'CF001',
          description: 'Rich espresso and milk',
          price: 85,
          available: true,
        },
        {
          id: '22222222-2222-2222-2222-222222222222',
          name: 'Matcha Tonic',
          categoryName: 'ชา',
          description: 'Uji matcha with sparkling water',
          price: 95,
          available: false,
        },
        ...Array.from({ length: 18 }, (_, index) => ({
          id: 'filler-' + index, name: 'Blend ' + index, price: 70, description: '', available: true, categoryName: 'กาแฟ',
        })),
      ],
      page: 0,
      size: 20,
      totalElements: 21,
    };

    const page1 = {
      content: [
        {
          id: '33333333-3333-3333-3333-333333333333',
          name: 'Americano',
          description: 'Single origin black coffee',
          price: 65,
          available: true,
        },
      ],
      page: 1,
      size: 20,
      totalElements: 25,
    };

    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify(page0), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(page1), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    renderMenu();

    expect(screen.getByText('กำลังโหลดรายการเมนูเครื่องดื่มและเบเกอรี่...')).toBeInTheDocument();

    expect(await screen.findByText('Iced Latte')).toBeInTheDocument();
    expect(screen.getByText('฿85.00')).toBeInTheDocument();
    expect(screen.getByText('Matcha Tonic')).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'พร้อมสั่ง' }));
    expect(screen.getByText('Iced Latte')).toBeInTheDocument();
    expect(screen.queryByText('Matcha Tonic')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'สินค้าหมดชั่วคราว' }));
    expect(screen.queryByText('Iced Latte')).not.toBeInTheDocument();
    expect(screen.getByText('Matcha Tonic')).toBeInTheDocument();

    await user.type(screen.getByLabelText('ค้นหาเมนูเครื่องดื่ม'), 'ไม่มีเมนูนี้');
    expect(await screen.findByText('ไม่พบเมนูที่ตรงกับเงื่อนไข')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'ล้างคำค้นหาและตัวกรอง' }));
    expect(screen.getByText('Iced Latte')).toBeInTheDocument();
    expect(screen.getByText('Matcha Tonic')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('หมวดหมู่'), 'ชา');
    expect(screen.getByText('Matcha Tonic')).toBeInTheDocument();
    expect(screen.queryByText('Iced Latte')).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('หมวดหมู่'), '');
    await user.type(screen.getByLabelText('ค้นหาเมนูเครื่องดื่ม'), 'CF001');
    expect(screen.getByText('Iced Latte')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('ค้นหาเมนูเครื่องดื่ม'));
    await user.click(screen.getByRole('button', { name: 'หน้าถัดไป' }));
    expect(await screen.findByText('Americano')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/v1/products?page=1&size=20',
      expect.any(Object)
    );
  });

  it('shows empty state when backend returns no products', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ content: [], page: 0, size: 20, totalElements: 0 }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    renderMenu();

    expect(await screen.findByText('ไม่พบเมนูที่ตรงกับเงื่อนไข')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'รีเฟรชเมนู' })).toBeInTheDocument();
  });

  it('shows error state and recovers on retry', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: 'INTERNAL_ERROR',
            message: 'ฐานข้อมูลไม่พร้อมใช้งาน',
            traceId: 'trace-err-1',
          }),
          { status: 500, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            content: [
              {
                id: '11111111-1111-1111-1111-111111111111',
                name: 'Espresso',
                description: 'Double shot',
                price: 60,
                available: true,
              },
            ],
            page: 0,
            size: 20,
            totalElements: 1,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    renderMenu();

    expect(await screen.findByRole('alert')).toHaveTextContent('ฐานข้อมูลไม่พร้อมใช้งาน');
    expect(screen.getByRole('alert')).toHaveTextContent('trace-err-1');

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'ลองโหลดใหม่' }));

    await waitFor(() => {
      expect(screen.getByText('Espresso')).toBeInTheDocument();
    });
  });
});
