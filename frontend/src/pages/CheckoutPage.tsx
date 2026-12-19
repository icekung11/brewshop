import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiClientError } from '../lib/api/client';
import { getCart } from '../lib/api/cart';
import { createOrder, payOrderMock } from '../lib/api/orders';
import type { Cart } from '../lib/api/types';
import { formatThb } from '../lib/utils/currency';
import { createIdempotencyKey } from '../lib/utils/idempotency';
import { EmptyState, ErrorState } from '../components/AsyncState';
import { Spinner } from '../components/Spinner';

export function CheckoutPage() {
  const navigate = useNavigate();

  const [cart, setCart] = useState<Cart | null>(null);
  const [loadStatus, setLoadStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [loadError, setLoadError] = useState<{
    message: string;
    code?: string;
    traceId?: string;
  } | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<{
    message: string;
    code?: string;
    traceId?: string;
  } | null>(null);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);

  const orderKeyRef = useRef<string>(createIdempotencyKey());
  const paymentKeyRef = useRef<string>(createIdempotencyKey());

  const retryLoad = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoadStatus('loading');
    setLoadError(null);

    getCart(controller.signal)
      .then((data) => {
        setCart(data);
        setLoadStatus('success');
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof ApiClientError) {
          setLoadError({ message: err.message, code: err.code, traceId: err.traceId });
        } else {
          setLoadError({ message: 'ไม่สามารถโหลดข้อมูลตะกร้าสำหรับชำระเงินได้' });
        }
        setLoadStatus('error');
      });

    return () => controller.abort();
  }, [reloadTick]);

  const hasUnavailable = Boolean(
    cart?.items.some((item) => item.available === false)
  );

  const handleCheckout = async (event: FormEvent) => {
    event.preventDefault();
    if (!cart || cart.items.length === 0 || hasUnavailable || submitting) return;

    setSubmitting(true);
    setSubmitError(null);

    try {
      let targetOrderId = createdOrderId;
      if (!targetOrderId) {
        const order = await createOrder(
          {
            pickupType: 'ASAP',
            cartId: cart.cartId,
            note: note.trim(),
          },
          orderKeyRef.current
        );
        targetOrderId = order.orderId;
        setCreatedOrderId(order.orderId);
      }

      await payOrderMock(targetOrderId, paymentKeyRef.current);
      navigate(`/orders/${encodeURIComponent(targetOrderId)}`, { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setSubmitError({
          message: err.message,
          code: err.code,
          traceId: err.traceId,
        });
      } else {
        setSubmitError({
          message: 'ไม่สามารถดำเนินการสั่งซื้อได้ กรุณาลองใหม่อีกครั้ง',
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-labelledby="checkout-heading" className="space-y-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="checkout-heading" className="brew-section-title">
          ยืนยันคำสั่งซื้อและชำระเงิน
        </h1>
        <Link to="/cart" className="brew-btn brew-btn--secondary text-sm">
          ← กลับไปแก้ไขตะกร้า
        </Link>
      </div>

      {loadStatus === 'loading' && (
        <div role="status" className="brew-state-box">
          <Spinner />
          <span>กำลังโหลดรายการสั่งซื้อของคุณ...</span>
        </div>
      )}

      {loadStatus === 'error' && loadError && (
        <ErrorState
          message={loadError.message}
          code={loadError.code}
          traceId={loadError.traceId}
          onRetry={retryLoad}
        />
      )}

      {loadStatus === 'success' && cart && cart.items.length === 0 && (
        <EmptyState
          title="ไม่มีสินค้าในตะกร้า"
          description="กรุณาเลือกสินค้าจากหน้าเมนูก่อนดำเนินการชำระเงิน"
          actionLabel="ไปที่หน้าเมนู"
          onAction={() => navigate('/menu')}
        />
      )}

      {loadStatus === 'success' && cart && cart.items.length > 0 && (
        <form
          onSubmit={handleCheckout}
          className="grid grid-cols-1 gap-6 lg:grid-cols-3"
        >
          <div className="space-y-5 lg:col-span-2">
            <div className="rounded-2xl border border-[#CFC4B6] bg-white p-5 shadow-2xs">
              <h2 className="m-0 mb-2 text-lg font-bold text-[#30231D]">
                การรับเครื่องดื่ม
              </h2>
              <p className="m-0 text-sm font-semibold text-[#39251F]">
                รับที่เคาน์เตอร์หน้าร้าน BrewSpace ทันทีที่ชงเสร็จ
              </p>
              <p className="brew-meta m-0 mt-1">
                บาริสต้าจะเริ่มชงเครื่องดื่มทันทีหลังยืนยันคำสั่งซื้อ ใช้เวลาเตรียมประมาณ 5–10 นาที
              </p>
            </div>

            <div className="rounded-2xl border border-[#CFC4B6] bg-white p-5 shadow-2xs">
              <label
                htmlFor="checkout-note"
                className="mb-2 block text-base font-bold text-[#30231D]"
              >
                หมายเหตุถึงบาริสต้า (ถ้ามี)
              </label>
              <textarea
                id="checkout-note"
                rows={3}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="เช่น แยกน้ำแข็ง หรือรับหลอดกระดาษ"
                className="brew-input"
              />
              <p className="brew-meta m-0 mt-1 text-right">
                {note.length}/500 ตัวอักษร
              </p>
            </div>

            <div className="rounded-2xl border border-[#CFC4B6] bg-white p-5 shadow-2xs">
              <h2 className="m-0 mb-2 text-lg font-bold text-[#30231D]">
                ช่องทางชำระเงิน
              </h2>
              <p className="brew-meta m-0">
                ระบบสาธิตของร้าน: กดยืนยันด้านล่างเพื่อส่งออเดอร์เข้าคิวบาริสต้าได้ทันที (ไม่มีการตัดเงินจริง)
              </p>
            </div>
          </div>

          <aside className="h-fit space-y-4 rounded-2xl border border-[#CFC4B6] bg-white p-5 shadow-2xs">
            <h2 className="m-0 text-lg font-bold text-[#241C18]">สรุปคำสั่งซื้อ</h2>

            <ul className="m-0 list-none space-y-2 p-0 text-sm">
              {cart.items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-2 border-b border-[#DED6CC]/60 pb-2"
                >
                  <span>
                    <span className="font-semibold">{item.productName}</span> × {item.quantity}
                    {item.sku && <span className="brew-trace-code ml-1.5">{item.sku}</span>}
                    {item.variantName && <small className="brew-meta block">{item.variantName}</small>}
                    {item.options.map(option => <small key={option.optionId} className="brew-meta block">
                      {[option.groupName, option.optionName].filter(Boolean).join(' · ')}
                      {Boolean(option.extraPrice) && ` (+${formatThb(option.extraPrice!)})`}
                    </small>)}
                  </span>
                  <span className="font-semibold">{formatThb(item.lineTotal)}</span>
                </li>
              ))}
            </ul>

            <div className="flex items-center justify-between text-base font-bold text-[#3E2723]">
              <span>ยอดชำระทั้งหมด</span>
              <span>{formatThb(cart.total)}</span>
            </div>

            {hasUnavailable ? (
              <div role="alert" className="brew-alert brew-alert--error text-sm">
                <span>
                  มีสินค้าหมดชั่วคราวในตะกร้า กรุณากลับไปแก้ไขตะกร้าก่อนสั่งซื้อ
                </span>
              </div>
            ) : null}

            {submitError ? (
              <div role="alert" className="brew-alert brew-alert--error text-sm">
                <div>
                  <p className="m-0 font-semibold">ดำเนินการไม่สำเร็จ</p>
                  <p className="m-0 mt-1 text-[#241C18]">{submitError.message}</p>
                  {submitError.code ? (
                    <span className="brew-trace-code mt-1 inline-block">
                      {submitError.code}
                    </span>
                  ) : null}
                  {submitError.traceId ? (
                    <span className="brew-trace-code mt-1 ml-1 inline-block">
                      traceId: {submitError.traceId}
                    </span>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSubmitError(null);
                    retryLoad();
                  }}
                  className="brew-btn brew-btn--secondary shrink-0 text-xs"
                >
                  อัปเดตตะกร้าสินค้า
                </button>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting || hasUnavailable}
              aria-busy={submitting}
              className="brew-btn brew-btn--primary brew-btn--full"
            >
              {submitting ? <Spinner /> : null}
              <span>
                {submitting
                  ? 'กำลังยืนยันและชำระเงิน...'
                  : createdOrderId
                    ? `ชำระเงินอีกครั้ง (${formatThb(cart.total)})`
                    : `ยืนยันสั่งซื้อและชำระเงิน ${formatThb(cart.total)}`}
              </span>
            </button>

            {createdOrderId ? (
              <Link
                to={`/orders/${encodeURIComponent(createdOrderId)}`}
                className="brew-btn brew-btn--secondary brew-btn--full text-sm"
              >
                ดูสถานะออเดอร์ที่สร้างไว้
              </Link>
            ) : null}
          </aside>
        </form>
      )}
    </section>
  );
}
