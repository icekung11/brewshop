interface StatusBadgeProps {
  available: boolean;
}

export function StatusBadge({ available }: StatusBadgeProps) {
  if (available) {
    return (
      <span className="brew-badge brew-badge--success">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="7" fill="currentColor" opacity="0.16" />
          <path
            d="M5 8.2L7 10.2L11.2 6"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>พร้อมสั่ง</span>
      </span>
    );
  }

  return (
    <span className="brew-badge brew-badge--error">
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <circle cx="8" cy="8" r="7" fill="currentColor" opacity="0.16" />
        <path
          d="M5.5 5.5L10.5 10.5M10.5 5.5L5.5 10.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
      <span>สินค้าหมดชั่วคราว</span>
    </span>
  );
}
