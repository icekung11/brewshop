interface PaginationProps {
  page: number;
  size: number;
  totalElements: number;
  onPageChange: (nextPage: number) => void;
  ariaLabel?: string;
}

export function Pagination({
  page,
  size,
  totalElements,
  onPageChange,
  ariaLabel = 'เปลี่ยนหน้าเมนู',
}: PaginationProps) {
  const safeSize = Math.max(1, size);
  const totalPages = Math.max(1, Math.ceil(totalElements / safeSize));
  const hasPrev = page > 0;
  const hasNext = (page + 1) * safeSize < totalElements;
  const startIdx = totalElements === 0 ? 0 : page * safeSize + 1;
  const endIdx = Math.min(totalElements, (page + 1) * safeSize);

  if (totalElements === 0) {
    return null;
  }

  return (
    <nav aria-label={ariaLabel} className="brew-pagination">
      <span className="brew-meta">
        แสดงรายการที่ {startIdx}–{endIdx} จากทั้งหมด {totalElements} รายการ (หน้า{' '}
        {page + 1} / {totalPages})
      </span>

      <div className="brew-pagination-controls">
        <button
          type="button"
          disabled={!hasPrev}
          onClick={() => onPageChange(page - 1)}
          aria-label="หน้าก่อนหน้า"
          className="brew-btn brew-btn--secondary text-sm"
        >
          ก่อนหน้า
        </button>
        <button
          type="button"
          disabled={!hasNext}
          onClick={() => onPageChange(page + 1)}
          aria-label="หน้าถัดไป"
          className="brew-btn brew-btn--secondary text-sm"
        >
          ถัดไป
        </button>
      </div>
    </nav>
  );
}
