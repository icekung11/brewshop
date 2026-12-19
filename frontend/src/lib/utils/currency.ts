export function formatThb(amount: number): string {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) {
    return '฿-';
  }

  const formatted = new Intl.NumberFormat('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

  return `฿${formatted}`;
}
