import type { OrderStatus } from '../lib/api/types';

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'PENDING_PAYMENT', label: 'รอชำระเงิน' },
  { status: 'CONFIRMED', label: 'ยืนยันออเดอร์' },
  { status: 'PREPARING', label: 'กำลังชง' },
  { status: 'READY_FOR_PICKUP', label: 'พร้อมรับ' },
  { status: 'COMPLETED', label: 'เสร็จสิ้น' },
];

export function OrderTimeline({ status }: { status: OrderStatus }) {
  if (status === 'CANCELLED') {
    return (
      <div
        role="status"
        className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-4 text-sm font-medium text-[#991B1B]"
      >
        คำสั่งซื้อนี้ถูกยกเลิกเรียบร้อยแล้ว
      </div>
    );
  }

  const currentIdx = STEPS.findIndex((step) => step.status === status);

  return (
    <ol
      aria-label="ลำดับสถานะออเดอร์"
      className="grid grid-cols-1 gap-2 sm:grid-cols-5"
    >
      {STEPS.map((step, index) => {
        const done = currentIdx > index;
        const active = currentIdx === index;

        return (
          <li
            key={step.status}
            aria-current={active ? 'step' : undefined}
            className={`rounded-xl border px-3 py-2.5 text-center text-sm ${
              active
                ? 'border-[#39251F] bg-[#39251F] font-semibold text-white shadow-xs'
                : done
                  ? 'border-[#86EFAC] bg-[#ECFDF5] font-semibold text-[#166534]'
                  : 'border-[#CFC4B6] bg-white font-medium text-[#5C4F46]'
            }`}
          >
            <span className="mr-1" aria-hidden="true">
              {done ? '✓' : `${index + 1}.`}
            </span>
            <span>{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
