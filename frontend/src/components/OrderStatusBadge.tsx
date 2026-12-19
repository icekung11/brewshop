import type { OrderStatus } from '../lib/api/types';

const STATUS_META: Record<
  OrderStatus,
  { label: string; badgeClass: string; symbol: string }
> = {
  PENDING_PAYMENT: {
    label: 'รอชำระเงิน',
    badgeClass: 'brew-badge--warning',
    symbol: '◔',
  },
  CONFIRMED: {
    label: 'ยืนยันออเดอร์แล้ว',
    badgeClass: 'brew-badge--neutral',
    symbol: '✓',
  },
  PREPARING: {
    label: 'กำลังเตรียมเครื่องดื่ม',
    badgeClass: 'brew-badge--warning',
    symbol: '☕',
  },
  READY_FOR_PICKUP: {
    label: 'พร้อมรับที่เคาน์เตอร์',
    badgeClass: 'brew-badge--success',
    symbol: '★',
  },
  COMPLETED: {
    label: 'รับสินค้าสำเร็จ',
    badgeClass: 'brew-badge--success',
    symbol: '✔',
  },
  CANCELLED: {
    label: 'ยกเลิกแล้ว',
    badgeClass: 'brew-badge--error',
    symbol: '✕',
  },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const meta = STATUS_META[status] ?? {
    label: status,
    badgeClass: 'brew-badge--neutral',
    symbol: '•',
  };

  return (
    <span className={`brew-badge ${meta.badgeClass}`}>
      <span aria-hidden="true">{meta.symbol}</span>
      <span>{meta.label}</span>
    </span>
  );
}
