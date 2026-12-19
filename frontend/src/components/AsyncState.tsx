import { Link } from 'react-router-dom';

interface LoadingMenuSkeletonProps {
  count?: number;
}

export function LoadingMenuSkeleton({ count = 6 }: LoadingMenuSkeletonProps) {
  return (
    <section
      aria-busy="true"
      aria-label="กำลังโหลดรายการสินค้า"
      className="mt-4 space-y-3"
    >
      <p className="brew-meta m-0" role="status">
        กำลังโหลดรายการเมนูเครื่องดื่มและเบเกอรี่...
      </p>
      <div className="brew-catalog-grid">
        {Array.from({ length: count }).map((_, index) => (
          <div key={index} className="brew-product-card" aria-hidden="true">
            <div className="brew-product-media brew-skeleton" />
            <div className="brew-product-body">
              <div className="brew-skeleton h-[22px] w-[45%] rounded-full" />
              <div className="brew-skeleton h-[22px] w-[80%]" />
              <div className="brew-skeleton h-4 w-full" />
              <div className="brew-skeleton h-4 w-[70%]" />
              <div className="brew-skeleton mt-2 h-11 w-full" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function LoadingDetailSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="กำลังโหลดรายละเอียดสินค้า"
      className="mt-4 space-y-3"
    >
      <p className="brew-meta m-0" role="status">
        กำลังโหลดรายละเอียดสินค้า...
      </p>
      <div className="brew-detail-layout">
        <div className="brew-detail-media brew-skeleton" aria-hidden="true" />
        <div className="brew-detail-panel" aria-hidden="true">
          <div className="brew-skeleton h-6 w-[120px] rounded-full" />
          <div className="brew-skeleton h-9 w-[70%]" />
          <div className="brew-skeleton h-8 w-[140px]" />
          <div className="brew-skeleton h-[72px] w-full" />
          <div className="brew-skeleton h-11 w-[220px]" />
        </div>
      </div>
    </section>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <section role="status" className="brew-state-box mt-6">
      <svg
        width="48"
        height="48"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#6B625B"
        strokeWidth="1.6"
        aria-hidden="true"
      >
        <path d="M5 8h11v6a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V8Z" />
        <path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2" />
      </svg>
      <h2 className="m-0 text-xl font-bold text-[#241C18]">{title}</h2>
      <p className="brew-meta m-0 max-w-[46ch]">{description}</p>
      {actionLabel && onAction ? (
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onAction}
            className="brew-btn brew-btn--primary text-sm"
          >
            {actionLabel}
          </button>
        </div>
      ) : null}
    </section>
  );
}

interface ErrorStateProps {
  title?: string;
  message: string;
  code?: string;
  traceId?: string;
  onRetry?: () => void;
  backToMenu?: boolean;
}

export function ErrorState({
  title = 'เกิดข้อผิดพลาดในการโหลดข้อมูล',
  message,
  code,
  traceId,
  onRetry,
  backToMenu = false,
}: ErrorStateProps) {
  return (
    <section role="alert" className="brew-alert brew-alert--error mt-6">
      <div>
        <h2 className="m-0 mb-1.5 text-lg font-bold">{title}</h2>
        <p className="m-0 mb-2 text-sm text-[#30231D]">
          {message}
        </p>
        {(code || traceId) && (
          <div className="flex flex-wrap items-center gap-2">
            {code ? <span className="brew-trace-code">code: {code}</span> : null}
            {traceId ? <span className="brew-trace-code">traceId: {traceId}</span> : null}
          </div>
        )}
      </div>

      {(onRetry || backToMenu) && (
        <div className="flex flex-wrap gap-2">
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="brew-btn brew-btn--danger shrink-0 text-sm"
            >
              ลองโหลดใหม่
            </button>
          ) : null}
          {backToMenu ? (
            <Link to="/menu" className="brew-btn brew-btn--secondary shrink-0 text-sm">
              กลับหน้าเมนู
            </Link>
          ) : null}
        </div>
      )}
    </section>
  );
}
