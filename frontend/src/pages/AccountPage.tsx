import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMvpNotice } from '../app/Layout';
import { useAuth } from '../features/auth/AuthContext';
import { ApiClientError } from '../lib/api/client';
import { getMyOrders } from '../lib/api/orders';
import type { OrderPage } from '../lib/api/types';
import { formatThb } from '../lib/utils/currency';
import { formatBangkokDateTime } from '../lib/utils/datetime';
import { EmptyState, ErrorState } from '../components/AsyncState';
import { OrderStatusBadge } from '../components/OrderStatusBadge';
import { Pagination } from '../components/Pagination';
import { Spinner } from '../components/Spinner';

const ROLE_LABELS: Record<string, string> = {
  CUSTOMER: 'ลูกค้าสมาชิก',
  BARISTA: 'บาริสต้า',
  ADMIN: 'ผู้ดูแลร้าน',
  OWNER: 'เจ้าของร้าน',
};

const ORDER_PAGE_SIZE = 10;

export function AccountPage() {
  const { user, logout, updateProfile, hasAnyRole } = useAuth();
  const { showToast } = useMvpNotice();
  const navigate = useNavigate();

  const [displayNameInput, setDisplayNameInput] = useState(
    user?.displayName || ''
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  const [orderPage, setOrderPage] = useState(0);
  const [ordersData, setOrdersData] = useState<OrderPage | null>(null);
  const [ordersStatus, setOrdersStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [ordersError, setOrdersError] = useState<{
    message: string;
    code?: string;
    traceId?: string;
  } | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const isCustomer = hasAnyRole(['CUSTOMER']);
  const isStaff = hasAnyRole(['BARISTA', 'ADMIN']);
  const isAdmin = hasAnyRole(['ADMIN']);
  const isOwner = hasAnyRole(['OWNER']);

  useEffect(() => {
    setDisplayNameInput(user?.displayName || '');
  }, [user?.displayName]);

  const retryOrders = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!isCustomer) {
      setOrdersStatus('success');
      setOrdersData({ content: [], page: 0, size: ORDER_PAGE_SIZE, totalElements: 0 });
      return;
    }

    const controller = new AbortController();
    setOrdersStatus('loading');
    setOrdersError(null);

    getMyOrders(orderPage, ORDER_PAGE_SIZE, controller.signal)
      .then((page) => {
        setOrdersData(page);
        setOrdersStatus('success');
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        if (error instanceof ApiClientError) {
          setOrdersError({
            message: error.message,
            code: error.code,
            traceId: error.traceId,
          });
        } else {
          setOrdersError({ message: 'ไม่สามารถโหลดประวัติออเดอร์ได้' });
        }
        setOrdersStatus('error');
      });

    return () => controller.abort();
  }, [isCustomer, orderPage, reloadTick]);

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = displayNameInput.trim();
    if (!trimmed || trimmed.length > 120) {
      setProfileFeedback({
        kind: 'error',
        message: 'กรุณากรอกชื่อที่แสดง 1–120 ตัวอักษร',
      });
      return;
    }
    setSavingProfile(true);
    setProfileFeedback(null);
    try {
      await updateProfile(trimmed);
      setProfileFeedback({
        kind: 'success',
        message: 'บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว',
      });
      showToast('อัปเดตชื่อโปรไฟล์แล้ว', 'success');
    } catch (err) {
      setProfileFeedback({
        kind: 'error',
        message:
          err instanceof ApiClientError
            ? err.message
            : 'ไม่สามารถอัปเดตโปรไฟล์ได้ กรุณาลองใหม่อีกครั้ง',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      showToast('ออกจากระบบเรียบร้อยแล้ว', 'info');
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  const orders = ordersData?.content ?? [];

  return (
    <div className="space-y-8 py-6">
      <section className="space-y-5 rounded-2xl border border-[#CFC4B6] bg-white p-6 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="brew-section-title">บัญชีของฉัน</h1>
            <p className="m-0 text-base font-semibold text-[#30231D]">
              {user?.displayName || user?.email}
            </p>
            <p className="brew-meta m-0">
              {user?.email} · ประเภทบัญชี:{' '}
              {user?.roles.map((r) => ROLE_LABELS[r] ?? r).join(', ')}
            </p>
          </div>
          <button
            type="button"
            disabled={loggingOut}
            aria-busy={loggingOut}
            onClick={handleLogout}
            className="brew-btn brew-btn--secondary text-sm"
          >
            {loggingOut ? <Spinner /> : null}
            <span>{loggingOut ? 'กำลังออกจากระบบ...' : 'ออกจากระบบ'}</span>
          </button>
        </div>

        <form
          onSubmit={handleSaveProfile}
          className="flex flex-col gap-3 border-t border-[#DED6CC] pt-4 sm:flex-row sm:items-end"
          noValidate
        >
          <div className="flex-1">
            <label
              htmlFor="account-display-name"
              className="mb-1 block text-xs font-semibold text-[#241C18]"
            >
              แก้ไขชื่อที่แสดง
            </label>
            <input
              id="account-display-name"
              type="text"
              maxLength={120}
              value={displayNameInput}
              onChange={(e) => setDisplayNameInput(e.target.value)}
              placeholder="กรอกชื่อที่ต้องการแสดง"
              className="brew-input"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            aria-busy={savingProfile}
            className="brew-btn brew-btn--primary shrink-0 text-sm"
          >
            {savingProfile ? <Spinner /> : null}
            <span>{savingProfile ? 'กำลังบันทึก...' : 'บันทึกโปรไฟล์'}</span>
          </button>
        </form>

        {profileFeedback ? (
          <div
            role={profileFeedback.kind === 'error' ? 'alert' : 'status'}
            className={`brew-alert ${
              profileFeedback.kind === 'error'
                ? 'brew-alert--error'
                : 'brew-alert--success'
            } text-sm`}
          >
            <span>{profileFeedback.message}</span>
          </div>
        ) : null}

        {isStaff || isAdmin || isOwner ? (
          <div className="flex flex-wrap gap-2 border-t border-[#DED6CC] pt-4">
            {isStaff ? (
              <Link to="/staff" className="brew-btn brew-btn--secondary text-sm">
                ไปหน้าคิวบาริสต้า
              </Link>
            ) : null}
            {isAdmin ? (
              <Link to="/admin" className="brew-btn brew-btn--secondary text-sm">
                ไปหน้าจัดการร้าน
              </Link>
            ) : null}
            {isOwner ? (
              <Link to="/owner" className="brew-btn brew-btn--secondary text-sm">
                ไปหน้ารายงานยอดขาย
              </Link>
            ) : null}
          </div>
        ) : null}
      </section>

      {isCustomer ? (
        <section aria-labelledby="order-history-heading" className="space-y-4">
          <h2 id="order-history-heading" className="brew-section-title">
            ประวัติออเดอร์ของคุณ
          </h2>

          {ordersStatus === 'loading' && (
            <div role="status" className="brew-state-box">
              กำลังโหลดประวัติออเดอร์...
            </div>
          )}

          {ordersStatus === 'error' && ordersError && (
            <ErrorState
              message={ordersError.message}
              code={ordersError.code}
              traceId={ordersError.traceId}
              onRetry={retryOrders}
            />
          )}

          {ordersStatus === 'success' && orders.length === 0 && (
            <EmptyState
              title="ยังไม่มีประวัติการสั่งซื้อ"
              description="เลือกดูเมนูเครื่องดื่มและสั่งออเดอร์แรกของคุณได้เลย"
              actionLabel="ไปที่หน้าเมนู"
              onAction={() => navigate('/menu')}
            />
          )}

          {ordersStatus === 'success' && orders.length > 0 && ordersData && (
            <>
              <div className="space-y-3">
                {orders.map((order) => (
                  <article
                    key={order.orderId}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#CFC4B6] bg-white p-4 shadow-2xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#3E2723]">
                          {order.orderNumber}
                        </span>
                        <OrderStatusBadge status={order.status} />
                      </div>
                      <p className="brew-meta m-0">
                        สั่งเมื่อ {formatBangkokDateTime(order.createdAt)} · ยอดสุทธิ{' '}
                        <span className="font-semibold text-[#241C18]">
                          {formatThb(order.total)}
                        </span>
                      </p>
                    </div>

                    <Link
                      to={`/orders/${encodeURIComponent(order.orderId)}`}
                      className="brew-btn brew-btn--secondary text-sm"
                    >
                      ติดตามสถานะ
                    </Link>
                  </article>
                ))}
              </div>

              <Pagination
                page={ordersData.page}
                size={ordersData.size}
                totalElements={ordersData.totalElements}
                onPageChange={(next) => setOrderPage(Math.max(0, next))}
                ariaLabel="เปลี่ยนหน้าประวัติออเดอร์"
              />
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}
