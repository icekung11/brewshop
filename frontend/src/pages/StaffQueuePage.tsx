import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMvpNotice } from '../app/Layout';
import { ApiClientError } from '../lib/api/client';
import { cancelOrder } from '../lib/api/orders';
import { getStaffOrders, updateStaffOrderStatus } from '../lib/api/staff';
import type { Order, OrderStatus } from '../lib/api/types';
import { formatThb } from '../lib/utils/currency';
import { formatBangkokDateTime } from '../lib/utils/datetime';
import { EmptyState, ErrorState } from '../components/AsyncState';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import { Spinner } from '../components/Spinner';

const COLUMNS: {
  status: OrderStatus;
  title: string;
  nextStatus: OrderStatus;
  actionLabel: string;
}[] = [
  {
    status: 'CONFIRMED',
    title: 'ออเดอร์ใหม่ รอชง',
    nextStatus: 'PREPARING',
    actionLabel: 'เริ่มจัดเตรียม',
  },
  {
    status: 'PREPARING',
    title: 'กำลังชงเครื่องดื่ม',
    nextStatus: 'READY_FOR_PICKUP',
    actionLabel: 'พร้อมรับแล้ว',
  },
  {
    status: 'READY_FOR_PICKUP',
    title: 'พร้อมเสิร์ฟที่เคาน์เตอร์',
    nextStatus: 'COMPLETED',
    actionLabel: 'ส่งมอบสำเร็จ',
  },
];

export function StaffQueuePage() {
  const { announce, showToast } = useMvpNotice();
  const [orders, setOrders] = useState<Order[]>([]);
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [error, setError] = useState<{
    message: string;
    code?: string;
    traceId?: string;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const reload = useCallback(() => {
    setReloadTick((prev) => prev + 1);
    showToast('กำลังโหลดคิวล่าสุด...', 'info');
  }, [showToast]);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    setError(null);

    getStaffOrders(0, 50, controller.signal)
      .then((page) => {
        setOrders(page.content);
        setStatus('success');
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof ApiClientError) {
          setError({ message: err.message, code: err.code, traceId: err.traceId });
        } else {
          setError({ message: 'ไม่สามารถโหลดคิวออเดอร์พนักงานได้' });
        }
        setStatus('error');
      });

    return () => controller.abort();
  }, [reloadTick]);

  const handleTransition = async (order: Order, nextStatus: OrderStatus) => {
    setUpdatingId(order.orderId);
    setActionError(null);
    setConfirmCancelId(null);
    try {
      const updated = await updateStaffOrderStatus(order.orderId, nextStatus);
      setOrders((prev) =>
        prev.map((item) => (item.orderId === order.orderId ? updated : item))
      );
      announce(`อัปเดตออเดอร์ ${order.orderNumber} เป็นสถานะ ${updated.status} แล้ว`);
      showToast(`อัปเดตออเดอร์ ${order.orderNumber} แล้ว`, 'success');
    } catch (err) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : 'ไม่สามารถเปลี่ยนสถานะออเดอร์ได้'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCancelOrder = async (order: Order) => {
    setUpdatingId(order.orderId);
    setActionError(null);
    try {
      const updated = await cancelOrder(order.orderId);
      setOrders((prev) =>
        prev.map((item) => (item.orderId === order.orderId ? updated : item))
      );
      setConfirmCancelId(null);
      announce(`ยกเลิกออเดอร์ ${order.orderNumber} แล้ว`);
      showToast(`ยกเลิกออเดอร์ ${order.orderNumber} แล้ว`, 'info');
    } catch (err) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : 'ไม่สามารถยกเลิกออเดอร์ได้'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const activeOrders = orders.filter(
    (o) =>
      o.status === 'CONFIRMED' ||
      o.status === 'PREPARING' ||
      o.status === 'READY_FOR_PICKUP'
  );

  return (
    <section aria-labelledby="staff-queue-heading" className="space-y-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 id="staff-queue-heading" className="brew-section-title">
            คิวออเดอร์บาริสต้า
          </h1>
          <p className="brew-meta m-0 mt-1">
            จัดการออเดอร์ตามลำดับคิวตั้งแต่เริ่มชงจนส่งมอบให้ลูกค้า
          </p>
        </div>

        <button
          type="button"
          disabled={status === 'loading'}
          aria-busy={status === 'loading'}
          onClick={reload}
          className="brew-btn brew-btn--secondary text-sm"
        >
          {status === 'loading' ? <Spinner /> : null}
          <span>รีเฟรชคิว</span>
        </button>
      </div>

      {actionError ? (
        <div role="alert" className="brew-alert brew-alert--error text-sm">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={reload}
            className="brew-btn brew-btn--secondary shrink-0 text-xs"
          >
            โหลดคิวใหม่
          </button>
        </div>
      ) : null}

      {status === 'loading' && (
        <div role="status" className="brew-state-box">
          กำลังโหลดคิวออเดอร์...
        </div>
      )}

      {status === 'error' && error && (
        <ErrorState
          message={error.message}
          code={error.code}
          traceId={error.traceId}
          onRetry={reload}
        />
      )}

      {status === 'success' && activeOrders.length === 0 && (
        <EmptyState
          title="ยังไม่มีออเดอร์ค้างในคิวขณะนี้"
          description="เมื่อลูกค้าชำระเงินยืนยันออเดอร์ รายการจะแสดงที่นี่เรียงตามเวลาสั่ง"
          actionLabel="รีเฟรชคิว"
          onAction={reload}
        />
      )}

      {status === 'success' && activeOrders.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {COLUMNS.map((col) => {
            const colOrders = activeOrders.filter((o) => o.status === col.status);
            return (
              <section
                key={col.status}
                aria-label={col.title}
                className="space-y-3 rounded-2xl border border-[#CFC4B6] bg-white p-4 shadow-2xs"
              >
                <div className="flex items-center justify-between border-b border-[#DED6CC] pb-2">
                  <h2 className="m-0 text-base font-bold text-[#241C18]">
                    {col.title}
                  </h2>
                  <span className="brew-badge brew-badge--neutral">
                    {colOrders.length}
                  </span>
                </div>

                {colOrders.length === 0 ? (
                  <p className="brew-meta m-0 py-4 text-center">ไม่มีรายการในสถานะนี้</p>
                ) : (
                  <div className="space-y-3">
                    {colOrders.map((order) => (
                      <article
                        key={order.orderId}
                        className="space-y-3 rounded-xl border border-[#CFC4B6] bg-[#F7F2E9] p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Link
                            to={`/orders/${encodeURIComponent(order.orderId)}`}
                            className="font-bold text-[#3E2723] underline"
                          >
                            {order.orderNumber}
                          </Link>
                          <OrderStatusBadge status={order.status} />
                        </div>

                        <p className="brew-meta m-0">
                          {formatBangkokDateTime(order.createdAt)} ·{' '}
                          {formatThb(order.total)}
                        </p>

                        {order.items && order.items.length > 0 ? (
                          <ul className="m-0 list-disc space-y-1 pl-4 text-sm">
                            {order.items.map((item) => (
                              <li key={item.id}>
                                <span>
                                  {item.quantity}× {item.productName} ({item.variantName})
                                </span>
                                {item.sku ? (
                                  <span className="brew-trace-code ml-1.5">{item.sku}</span>
                                ) : null}
                                {item.options && item.options.length > 0 ? (
                                  <span className="brew-meta block text-xs">
                                    {item.options
                                      .map((o) => o.optionName)
                                      .join(', ')}
                                  </span>
                                ) : null}
                              </li>
                            ))}
                          </ul>
                        ) : null}

                        {order.note ? (
                          <p className="m-0 rounded-lg border border-[#D8CEC0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#30231D]">
                            หมายเหตุ: {order.note}
                          </p>
                        ) : null}

                        <div className="space-y-2">
                          <button
                            type="button"
                            disabled={updatingId === order.orderId}
                            aria-busy={updatingId === order.orderId && confirmCancelId !== order.orderId}
                            onClick={() =>
                              handleTransition(order, col.nextStatus)
                            }
                            className="brew-btn brew-btn--primary brew-btn--full text-sm"
                          >
                            {updatingId === order.orderId && confirmCancelId !== order.orderId ? <Spinner /> : null}
                            <span>
                              {updatingId === order.orderId && confirmCancelId !== order.orderId
                                ? 'กำลังอัปเดต...'
                                : col.actionLabel}
                            </span>
                          </button>

                          {order.status === 'CONFIRMED' ? (
                            confirmCancelId === order.orderId ? (
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  disabled={updatingId === order.orderId}
                                  aria-busy={updatingId === order.orderId}
                                  onClick={() => handleCancelOrder(order)}
                                  className="brew-btn brew-btn--danger flex-1 text-xs"
                                >
                                  {updatingId === order.orderId ? <Spinner /> : null}
                                  <span>ยืนยันยกเลิกออเดอร์</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={updatingId === order.orderId}
                                  onClick={() => setConfirmCancelId(null)}
                                  className="brew-btn brew-btn--secondary flex-1 text-xs"
                                >
                                  ไม่ยกเลิก
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={updatingId === order.orderId}
                                onClick={() => setConfirmCancelId(order.orderId)}
                                className="brew-btn brew-btn--ghost-danger brew-btn--full text-xs"
                              >
                                ยกเลิกออเดอร์
                              </button>
                            )
                          ) : null}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}
