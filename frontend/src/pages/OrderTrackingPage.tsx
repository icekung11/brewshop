import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMvpNotice } from '../app/Layout';
import { useAuth } from '../features/auth/AuthContext';
import { ApiClientError } from '../lib/api/client';
import { cancelOrder, getOrderById, payOrderMock } from '../lib/api/orders';
import type { Order, OrderStatus } from '../lib/api/types';
import { formatThb } from '../lib/utils/currency';
import { formatBangkokDateTime } from '../lib/utils/datetime';
import { createIdempotencyKey } from '../lib/utils/idempotency';
import { ErrorState } from '../components/AsyncState';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import { OrderTimeline } from '../components/OrderTimeline';
import { Spinner } from '../components/Spinner';

const ACTIVE_POLL_STATUSES: OrderStatus[] = [
  'PENDING_PAYMENT',
  'CONFIRMED',
  'PREPARING',
  'READY_FOR_PICKUP',
];

export function OrderTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const { hasAnyRole } = useAuth();
  const { showToast } = useMvpNotice();
  const [order, setOrder] = useState<Order | null>(null);
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [error, setError] = useState<{
    message: string;
    code?: string;
    traceId?: string;
  } | null>(null);
  const [busyAction, setBusyAction] = useState<'pay' | 'cancel' | 'refresh' | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const paymentKeyRef = useRef<string>(createIdempotencyKey());
  const isCustomer = hasAnyRole(['CUSTOMER']);
  const isStaff = hasAnyRole(['BARISTA', 'ADMIN']);

  const retry = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    if (!order || order.orderId !== id) {
      setStatus('loading');
      setOrder(null);
      setActionFeedback(null);
      paymentKeyRef.current = createIdempotencyKey();
    }
    setError(null);

    getOrderById(id, controller.signal)
      .then((data) => {
        setOrder(data);
        setStatus('success');
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof ApiClientError) {
          setError({ message: err.message, code: err.code, traceId: err.traceId });
        } else {
          setError({ message: 'ไม่สามารถโหลดสถานะออเดอร์ได้' });
        }
        setStatus('error');
      });

    return () => controller.abort();
  }, [id, reloadTick]);

  useEffect(() => {
    if (!id || !order || !ACTIVE_POLL_STATUSES.includes(order.status)) {
      return;
    }
    let active = true;
    const timer = window.setInterval(() => {
      getOrderById(id)
        .then((latest) => {
          if (active) setOrder(latest);
        })
        .catch(() => {
          // Keep current state if background poll fails transiently.
        });
    }, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [id, order?.status]);

  const handlePayMock = async () => {
    if (!id || busyAction) return;
    setBusyAction('pay');
    setActionFeedback(null);
    try {
      await payOrderMock(id, paymentKeyRef.current);
      const refreshed = await getOrderById(id);
      setOrder(refreshed);
      setActionFeedback({
        kind: 'success',
        message: 'ชำระเงินเรียบร้อยแล้ว ส่งออเดอร์ให้บาริสต้าเริ่มชงแล้ว',
      });
    } catch (err) {
      setActionFeedback({
        kind: 'error',
        message:
          err instanceof ApiClientError ? err.message : 'ไม่สามารถชำระเงินได้ กรุณาลองใหม่',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleManualRefresh = async () => {
    if (!id || busyAction) return;
    setBusyAction('refresh');
    try {
      const latest = await getOrderById(id);
      setOrder(latest);
      setActionFeedback({
        kind: 'success',
        message: 'อัปเดตสถานะออเดอร์ล่าสุดแล้ว',
      });
      showToast('เช็กสถานะออเดอร์ล่าสุดแล้ว', 'info');
    } catch (err) {
      setActionFeedback({
        kind: 'error',
        message:
          err instanceof ApiClientError ? err.message : 'ไม่สามารถอัปเดตสถานะได้',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancel = async () => {
    if (!id || busyAction) return;
    setBusyAction('cancel');
    setActionFeedback(null);
    try {
      const updated = await cancelOrder(id);
      setOrder(updated);
      setActionFeedback({
        kind: 'success',
        message: 'ยกเลิกออเดอร์เรียบร้อยแล้ว',
      });
      showToast('ยกเลิกคำสั่งซื้อแล้ว', 'info');
    } catch (err) {
      setActionFeedback({
        kind: 'error',
        message:
          err instanceof ApiClientError ? err.message : 'ไม่สามารถยกเลิกออเดอร์ได้',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const canCancel =
    order?.status === 'PENDING_PAYMENT' || order?.status === 'CONFIRMED';

  return (
    <div className="space-y-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to={isStaff && !isCustomer ? '/staff' : '/account'} className="brew-back-link">
          {isStaff && !isCustomer ? '← คิวบาริสต้า' : '← ประวัติออเดอร์'}
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {status === 'success' && order ? (
            <button
              type="button"
              disabled={busyAction !== null}
              aria-busy={busyAction === 'refresh'}
              onClick={handleManualRefresh}
              className="brew-btn brew-btn--ghost text-sm"
            >
              {busyAction === 'refresh' ? <Spinner /> : null}
              <span>
                {busyAction === 'refresh' ? 'กำลังอัปเดต...' : 'เช็กสถานะล่าสุด'}
              </span>
            </button>
          ) : null}
          {isCustomer ? (
            <Link to="/menu" className="brew-btn brew-btn--secondary text-sm">
              สั่งเมนูเพิ่ม
            </Link>
          ) : null}
        </div>
      </div>

      {status === 'loading' && (
        <div role="status" className="brew-state-box">
          กำลังโหลดสถานะออเดอร์...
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

      {status === 'success' && order && (
        <article className="space-y-6 rounded-2xl border border-[#CFC4B6] bg-white p-6 shadow-2xs">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="brew-meta m-0">หมายเลขคำสั่งซื้อ</p>
              <h1 className="m-0 text-2xl font-bold text-[#3E2723]">
                {order.orderNumber}
              </h1>
              <p className="brew-meta m-0 mt-1">
                สั่งเมื่อ {formatBangkokDateTime(order.createdAt)} · รับที่เคาน์เตอร์หน้าร้าน
              </p>
            </div>
            <OrderStatusBadge status={order.status} />
          </div>

          <OrderTimeline status={order.status} />

          {order.status === 'PENDING_PAYMENT' && order.expiresAt ? (
            <div
              role="status"
              className="brew-alert brew-alert--warning text-sm"
            >
              <span>
                กรุณาชำระเงินภายใน {formatBangkokDateTime(order.expiresAt)} เพื่อยืนยันออเดอร์
              </span>
            </div>
          ) : null}

          {order.status === 'READY_FOR_PICKUP' ? (
            <div
              role="status"
              className="rounded-xl border border-[#BBF7D0] bg-[#ECFDF5] p-4 text-sm font-semibold text-[#166534]"
            >
              {isCustomer
                ? `เครื่องดื่มของคุณพร้อมรับแล้วที่เคาน์เตอร์ BrewSpace (แจ้งหมายเลข ${order.orderNumber})`
                : `ออเดอร์นี้พร้อมส่งมอบให้ลูกค้าที่เคาน์เตอร์ (${order.orderNumber})`}
            </div>
          ) : null}

          {actionFeedback ? (
            <div
              role={actionFeedback.kind === 'error' ? 'alert' : 'status'}
              className={`brew-alert ${
                actionFeedback.kind === 'error'
                  ? 'brew-alert--error'
                  : 'brew-alert--success'
              } text-sm`}
            >
              <span>{actionFeedback.message}</span>
            </div>
          ) : null}

          {order.note ? (
            <div className="rounded-xl border border-[#CFC4B6] bg-[#F5EFE6] p-3 text-sm text-[#30231D]">
              <strong>หมายเหตุถึงบาริสต้า:</strong> {order.note}
            </div>
          ) : null}

          {order.items && order.items.length > 0 ? (
            <div className="space-y-2 border-t border-[#DED6CC] pt-4">
              <h2 className="m-0 text-base font-bold text-[#241C18]">รายการสินค้า</h2>
              <ul className="m-0 list-none space-y-2 p-0 text-sm">
                {order.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-start justify-between gap-2"
                  >
                    <div>
                      <span className="font-semibold">
                        {item.productName} ({item.variantName}) × {item.quantity}
                      </span>
                      {item.sku ? (
                        <span className="brew-trace-code ml-2">{item.sku}</span>
                      ) : null}
                      {item.options && item.options.length > 0 ? (
                        <p className="brew-meta m-0">
                          {item.options.map((o) => [o.groupName, o.optionName].filter(Boolean).join(' · ')).join(', ')}
                        </p>
                      ) : null}
                    </div>
                    <span className="font-semibold">
                      {formatThb(item.unitPrice * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#DED6CC] pt-4">
            <div className="text-lg font-bold text-[#3E2723]">
              ยอดสุทธิ: {formatThb(order.total)}
            </div>

            <div className="flex flex-wrap gap-3">
              {order.status === 'PENDING_PAYMENT' && isCustomer ? (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  aria-busy={busyAction === 'pay'}
                  onClick={handlePayMock}
                  className="brew-btn brew-btn--primary text-sm"
                >
                  {busyAction === 'pay' ? <Spinner /> : null}
                  <span>
                    {busyAction === 'pay' ? 'กำลังชำระเงิน...' : 'ชำระเงินตอนนี้'}
                  </span>
                </button>
              ) : null}

              {canCancel ? (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  aria-busy={busyAction === 'cancel'}
                  onClick={handleCancel}
                  className="brew-btn brew-btn--danger text-sm"
                >
                  {busyAction === 'cancel' ? <Spinner /> : null}
                  <span>
                    {busyAction === 'cancel' ? 'กำลังยกเลิก...' : 'ยกเลิกออเดอร์'}
                  </span>
                </button>
              ) : null}
            </div>
          </div>

          {order.history && order.history.length > 0 ? (
            <div className="space-y-2 border-t border-[#DED6CC] pt-4">
              <h2 className="m-0 text-base font-bold text-[#241C18]">
                ประวัติการเปลี่ยนสถานะ
              </h2>
              <ul className="m-0 list-none space-y-2 p-0 text-sm">
                {order.history.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F8F4ED] px-3 py-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <OrderStatusBadge status={entry.status} />
                      {entry.reason ? (
                        <span className="brew-meta">{entry.reason}</span>
                      ) : null}
                    </div>
                    <span className="brew-meta">
                      {formatBangkokDateTime(entry.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </article>
      )}
    </div>
  );
}
