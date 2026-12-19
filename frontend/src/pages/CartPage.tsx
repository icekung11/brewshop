import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMvpNotice } from '../app/Layout';
import { ApiClientError } from '../lib/api/client';
import { deleteCartItem, getCart, updateCartItem } from '../lib/api/cart';
import type { Cart } from '../lib/api/types';
import { formatThb } from '../lib/utils/currency';
import { EmptyState, ErrorState } from '../components/AsyncState';
import { Spinner } from '../components/Spinner';

export function CartPage() {
  const navigate = useNavigate();
  const { announce, showToast } = useMvpNotice();
  const [cart, setCart] = useState<Cart | null>(null);
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [error, setError] = useState<{
    message: string;
    code?: string;
    traceId?: string;
  } | null>(null);
  const [mutatingId, setMutatingId] = useState<string | null>(null);
  const [mutatingKind, setMutatingKind] = useState<'dec' | 'inc' | 'del' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const retry = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    setError(null);

    getCart(controller.signal)
      .then((data) => {
        setCart(data);
        setStatus('success');
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof ApiClientError) {
          setError({ message: err.message, code: err.code, traceId: err.traceId });
        } else {
          setError({ message: 'ไม่สามารถโหลดตะกร้าสินค้าได้' });
        }
        setStatus('error');
      });

    return () => controller.abort();
  }, [reloadTick]);

  const handleQuantityChange = async (
    itemId: string,
    nextQty: number,
    kind: 'dec' | 'inc'
  ) => {
    if (nextQty < 1 || nextQty > 99) return;
    setMutatingId(itemId);
    setMutatingKind(kind);
    setActionError(null);
    try {
      const updated = await updateCartItem(itemId, { quantity: nextQty });
      setCart(updated);
      announce(`อัปเดตจำนวนสินค้าเป็น ${nextQty} แก้ว`);
      showToast(`ปรับจำนวนเป็น ${nextQty} แก้วแล้ว`, 'info');
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : 'ไม่สามารถอัปเดตจำนวนได้'
      );
    } finally {
      setMutatingId(null);
      setMutatingKind(null);
    }
  };

  const handleRemove = async (itemId: string) => {
    setMutatingId(itemId);
    setMutatingKind('del');
    setActionError(null);
    try {
      const maybeUpdated = await deleteCartItem(itemId);
      if (maybeUpdated) {
        setCart(maybeUpdated);
      } else {
        setCart((prev) =>
          prev
            ? {
                ...prev,
                items: prev.items.filter((it) => it.id !== itemId),
              }
            : prev
        );
        retry();
      }
      announce('ลบรายการออกจากตะกร้าแล้ว');
      showToast('นำรายการออกจากตะกร้าแล้ว', 'info');
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : 'ไม่สามารถลบสินค้าได้'
      );
    } finally {
      setMutatingId(null);
      setMutatingKind(null);
    }
  };

  const hasUnavailable = Boolean(
    cart?.items.some((item) => item.available === false)
  );

  return (
    <section aria-labelledby="cart-heading" className="space-y-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="cart-heading" className="brew-section-title">
          ตะกร้าสินค้าของคุณ
        </h1>
        <Link to="/menu" className="brew-btn brew-btn--secondary text-sm">
          + เลือกเมนูเพิ่ม
        </Link>
      </div>

      {actionError ? (
        <div role="alert" className="brew-alert brew-alert--error text-sm">
          <span>{actionError}</span>
        </div>
      ) : null}

      {status === 'loading' && (
        <div role="status" className="brew-state-box">
          กำลังโหลดรายการในตะกร้า...
        </div>
      )}

      {status === 'error' && error && (
        <ErrorState
          message={error.message}
          code={error.code}
          traceId={error.traceId}
          onRetry={retry}
          backToMenu
        />
      )}

      {status === 'success' && cart && cart.items.length === 0 && (
        <EmptyState
          title="ตะกร้าสินค้ายังว่างอยู่"
          description="เลือกเครื่องดื่มที่คุณชอบจากหน้าเมนูเพื่อเริ่มสั่งซื้อ"
          actionLabel="เลือกดูเมนู"
          onAction={() => navigate('/menu')}
        />
      )}

      {status === 'success' && cart && cart.items.length > 0 && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            {cart.items.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-[#CFC4B6] bg-white p-4 shadow-2xs sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="m-0 text-base font-bold text-[#241C18]">
                      {item.productName}
                    </h2>
                    {item.sku ? (
                      <span className="brew-trace-code">{item.sku}</span>
                    ) : null}
                    {item.variantName ? (
                      <span className="brew-badge brew-badge--neutral">
                        {item.variantName}
                      </span>
                    ) : null}
                    {item.available === false ? (
                      <span className="brew-badge brew-badge--error">หมดชั่วคราว</span>
                    ) : null}
                  </div>

                  {item.options.length > 0 ? (
                    <p className="brew-meta m-0">
                      {item.options
                        .map((o) => {
                          const label = [o.groupName, o.optionName].filter(Boolean).join(' · ') || 'ตัวเลือกเพิ่มเติม';
                          return o.extraPrice && o.extraPrice > 0
                            ? `${label} (+${formatThb(o.extraPrice)})`
                            : label;
                        })
                        .join(', ')}
                    </p>
                  ) : null}

                  <p className="brew-meta m-0">
                    แก้วละ {formatThb(item.unitPrice)} · รวม{' '}
                    <span className="font-semibold text-[#39251F]">
                      {formatThb(item.lineTotal)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={mutatingId === item.id || item.quantity <= 1}
                    aria-busy={mutatingId === item.id && mutatingKind === 'dec'}
                    onClick={() => handleQuantityChange(item.id, item.quantity - 1, 'dec')}
                    aria-label={`ลดจำนวน ${item.productName}`}
                    className="brew-btn brew-btn--secondary px-3 text-sm"
                  >
                    {mutatingId === item.id && mutatingKind === 'dec' ? <Spinner /> : '−'}
                  </button>
                  <span
                    key={item.quantity}
                    aria-label={`จำนวน ${item.productName}`}
                    className="brew-qty-pop min-w-[2rem] text-center font-semibold"
                  >
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    disabled={mutatingId === item.id || item.quantity >= 99}
                    aria-busy={mutatingId === item.id && mutatingKind === 'inc'}
                    onClick={() => handleQuantityChange(item.id, item.quantity + 1, 'inc')}
                    aria-label={`เพิ่มจำนวน ${item.productName}`}
                    className="brew-btn brew-btn--secondary px-3 text-sm"
                  >
                    {mutatingId === item.id && mutatingKind === 'inc' ? <Spinner /> : '+'}
                  </button>
                  <button
                    type="button"
                    disabled={mutatingId === item.id}
                    aria-busy={mutatingId === item.id && mutatingKind === 'del'}
                    onClick={() => handleRemove(item.id)}
                    aria-label={`ลบ ${item.productName}`}
                    className="brew-btn brew-btn--ghost-danger text-sm"
                  >
                    {mutatingId === item.id && mutatingKind === 'del' ? <Spinner /> : null}
                    <span>ลบ</span>
                  </button>
                </div>
              </article>
            ))}
          </div>

          <aside className="h-fit space-y-4 rounded-2xl border border-[#CFC4B6] bg-white p-5 shadow-2xs">
            <h2 className="m-0 text-lg font-bold text-[#30231D]">สรุปยอดตะกร้า</h2>
            <div className="flex items-center justify-between text-sm text-[#5C4F46]">
              <span>ค่าเครื่องดื่ม ({cart.items.length} รายการ)</span>
              <span className="font-semibold text-[#30231D]">
                {formatThb(cart.subtotal)}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-[#CFC4B6] pt-3 text-base font-bold text-[#39251F]">
              <span>ยอดรวมทั้งสิ้น</span>
              <span>{formatThb(cart.total)}</span>
            </div>
            <p className="brew-meta m-0">
              รับเครื่องดื่มได้ที่เคาน์เตอร์หน้าร้านทันทีเมื่อบาริสต้าชงเสร็จ
            </p>

            {hasUnavailable ? (
              <p role="alert" className="m-0 text-sm text-[#B91C1C]">
                กรุณาลบสินค้าที่หมดชั่วคราวออกก่อนดำเนินการสั่งซื้อ
              </p>
            ) : null}

            <button
              type="button"
              disabled={hasUnavailable}
              onClick={() => navigate('/checkout')}
              className="brew-btn brew-btn--primary brew-btn--full"
            >
              ไปหน้าชำระเงิน
            </button>
          </aside>
        </div>
      )}
    </section>
  );
}
