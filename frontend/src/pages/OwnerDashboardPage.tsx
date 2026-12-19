import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useMvpNotice } from '../app/Layout';
import {
  getOwnerAuditLogs,
  getOwnerSalesReport,
  getSystemCacheStatus,
} from '../lib/api/admin';
import { ApiClientError } from '../lib/api/client';
import type { AuditLog, CacheStatus, SalesReport } from '../lib/api/types';
import { formatThb } from '../lib/utils/currency';
import { formatBangkokDateTime } from '../lib/utils/datetime';
import { EmptyState, ErrorState } from '../components/AsyncState';
import { Pagination } from '../components/Pagination';
import { Spinner } from '../components/Spinner';

const TOP_MENU_PAGE_SIZE = 10;
const AUDIT_PAGE_SIZE = 20;

function daysAgoBangkok(daysBack: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(
    new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000)
  );
}

function todayBangkok(): string {
  return daysAgoBangkok(0);
}

function thirtyDaysAgoBangkok(): string {
  return daysAgoBangkok(29);
}

function nowTimeLabel(): string {
  return new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date());
}

function validateDateRange(from: string, to: string): string | null {
  if (!from || !to) return 'กรุณาระบุวันที่เริ่มต้นและวันที่สิ้นสุด';
  const fromMs = Date.parse(`${from}T00:00:00Z`);
  const toMs = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) {
    return 'รูปแบบวันที่ไม่ถูกต้อง';
  }
  if (fromMs > toMs) {
    return 'วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด';
  }
  const days = Math.round((toMs - fromMs) / (24 * 60 * 60 * 1000));
  if (days > 366) {
    return 'ระบุช่วงรายงานได้ไม่เกิน 1 ปี (366 วัน)';
  }
  return null;
}

function csvEscape(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function OwnerDashboardPage() {
  const { showToast } = useMvpNotice();

  const [fromInput, setFromInput] = useState(thirtyDaysAgoBangkok);
  const [toInput, setToInput] = useState(todayBangkok);
  const [appliedRange, setAppliedRange] = useState(() => ({
    from: thirtyDaysAgoBangkok(),
    to: todayBangkok(),
  }));
  const [filterError, setFilterError] = useState<string | null>(null);
  const [filterErrorPulse, setFilterErrorPulse] = useState(0);
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState<string>('');
  const [manualSpinning, setManualSpinning] = useState(false);
  const manualTriggerRef = useRef(false);

  const [salesPage, setSalesPage] = useState(0);
  const [report, setReport] = useState<SalesReport | null>(null);
  const [salesStatus, setSalesStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [salesError, setSalesError] = useState<string | null>(null);
  const [salesTick, setSalesTick] = useState(0);

  const [auditPage, setAuditPage] = useState(0);
  const [auditData, setAuditData] = useState<{
    content: AuditLog[];
    page: number;
    size: number;
    totalElements: number;
  } | null>(null);
  const [auditStatus, setAuditStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditTick, setAuditTick] = useState(0);

  const [cacheStatus, setCacheStatus] = useState<CacheStatus | null>(null);

  const retrySales = useCallback(() => {
    manualTriggerRef.current = true;
    setSalesTick((prev) => prev + 1);
  }, []);

  const retryAudit = useCallback(() => {
    setAuditTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    getSystemCacheStatus(controller.signal)
      .then((res) => setCacheStatus(res))
      .catch(() => {
        // Optional diagnostic status; ignore in mock environments
      });
    return () => controller.abort();
  }, [salesTick]);

  useEffect(() => {
    const controller = new AbortController();
    const wasManual = manualTriggerRef.current;
    manualTriggerRef.current = false;

    setSalesStatus('loading');
    setSalesError(null);
    if (wasManual) {
      setManualSpinning(true);
    }
    const startedAt = Date.now();

    getOwnerSalesReport(
      {
        from: appliedRange.from,
        to: appliedRange.to,
        page: salesPage,
        size: TOP_MENU_PAGE_SIZE,
      },
      controller.signal
    )
      .then((sales) => {
        setReport(sales);
        setSalesStatus('success');
        setLastUpdatedLabel(nowTimeLabel());
        if (wasManual) {
          const elapsed = Date.now() - startedAt;
          const remaining = Math.max(0, 220 - elapsed);
          window.setTimeout(() => {
            setManualSpinning(false);
          }, remaining);
          showToast(
            `ดึงรายงานช่วง ${appliedRange.from} ถึง ${appliedRange.to} เรียบร้อยแล้ว`,
            'success'
          );
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setManualSpinning(false);
        const msg =
          err instanceof ApiClientError
            ? err.message
            : 'ไม่สามารถโหลดรายงานยอดขายได้';
        setSalesError(msg);
        setSalesStatus('error');
        if (wasManual) {
          showToast(msg, 'error');
        }
      });

    return () => controller.abort();
  }, [appliedRange, salesPage, salesTick, showToast]);

  useEffect(() => {
    const controller = new AbortController();
    setAuditStatus('loading');
    setAuditError(null);

    getOwnerAuditLogs(auditPage, AUDIT_PAGE_SIZE, controller.signal)
      .then((audit) => {
        setAuditData(audit);
        setAuditStatus('success');
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setAuditError(
          err instanceof ApiClientError
            ? err.message
            : 'ไม่สามารถโหลดประวัติการทำงานของระบบได้'
        );
        setAuditStatus('error');
      });

    return () => controller.abort();
  }, [auditPage, auditTick]);

  const applyRangeAndFetch = (nextFrom: string, nextTo: string) => {
    const rangeErr = validateDateRange(nextFrom, nextTo);
    if (rangeErr) {
      setFilterError(rangeErr);
      setFilterErrorPulse((p) => p + 1);
      showToast(rangeErr, 'error');
      return;
    }
    setFilterError(null);
    setFromInput(nextFrom);
    setToInput(nextTo);
    setSalesPage(0);
    manualTriggerRef.current = true;
    setAppliedRange({ from: nextFrom, to: nextTo });
    setSalesTick((prev) => prev + 1);
    setAuditTick((prev) => prev + 1);
  };

  const handleFilter = (e: FormEvent) => {
    e.preventDefault();
    applyRangeAndFetch(fromInput, toInput);
  };

  const handleExportCsv = () => {
    if (!report) return;
    const lines: string[] = [
      ['ช่วงวันที่เริ่มต้น', appliedRange.from, 'ถึงวันที่', appliedRange.to]
        .map(csvEscape)
        .join(','),
      ['ออเดอร์ที่ส่งมอบแล้ว', report.completedOrders].map(csvEscape).join(','),
      ['ยอดขายรวม (บาท)', report.grossSales.toFixed(2)].map(csvEscape).join(','),
      ['ยอดขายสุทธิ (บาท)', report.netSales.toFixed(2)].map(csvEscape).join(','),
      '',
      ['เมนูขายดี', 'จำนวนแก้ว', 'ยอดขาย (บาท)'].map(csvEscape).join(','),
      ...report.topMenus.map((m) =>
        [m.productName, m.quantity, m.revenue.toFixed(2)].map(csvEscape).join(',')
      ),
    ];

    if (report.lowStockIngredients.length > 0) {
      lines.push(
        '',
        ['วัตถุดิบใกล้หมด', 'พร้อมใช้', 'เกณฑ์เตือน', 'หน่วย']
          .map(csvEscape)
          .join(','),
        ...report.lowStockIngredients.map((i) =>
          [i.name, i.available, i.lowStockThreshold, i.unit]
            .map(csvEscape)
            .join(',')
        )
      );
    }

    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `brewspace-sales-${appliedRange.from}-to-${appliedRange.to}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('ดาวน์โหลดไฟล์รายงาน CSV แล้ว', 'success');
  };

  const isFetching = salesStatus === 'loading' || manualSpinning;
  const logs = auditData?.content ?? [];
  const todayStr = todayBangkok();

  return (
    <section aria-labelledby="owner-heading" className="space-y-6 py-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 id="owner-heading" className="brew-section-title">
              รายงานยอดขายและประวัติระบบ
            </h1>
            {cacheStatus ? (
              <span
                className={`brew-badge ${
                  cacheStatus.connected ? 'brew-badge--success' : 'brew-badge--neutral'
                }`}
              >
                {cacheStatus.connected
                  ? `Redis Cache (${cacheStatus.endpoint}) เชื่อมต่อแล้ว`
                  : 'PostgreSQL หลัก · พร้อมเชื่อม Redis อัตโนมัติ'}
              </span>
            ) : null}
          </div>
          <p className="brew-meta m-0">
            สรุปยอดขายจากออเดอร์ที่ส่งมอบสำเร็จ เมนูขายดี วัตถุดิบใกล้หมด และประวัติการแก้ไขข้อมูล
          </p>
          {lastUpdatedLabel ? (
            <p className="brew-meta m-0 text-xs font-medium text-[#39251F]">
              ช่วงข้อมูลที่แสดง: <strong>{appliedRange.from}</strong> ถึง{' '}
              <strong>{appliedRange.to}</strong> · อัปเดตล่าสุด {lastUpdatedLabel} น.
            </p>
          ) : null}
        </div>

        <div className="space-y-2.5 rounded-2xl border border-[#CFC4B6] bg-white p-4 shadow-2xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-[#5C4F46]">ช่วงด่วน:</span>
            <button
              type="button"
              disabled={isFetching}
              aria-pressed={appliedRange.from === todayStr && appliedRange.to === todayStr}
              onClick={() => applyRangeAndFetch(todayStr, todayStr)}
              className={`brew-chip px-3 py-1 text-xs ${
                appliedRange.from === todayStr && appliedRange.to === todayStr
                  ? 'brew-chip--active'
                  : ''
              }`}
            >
              วันนี้
            </button>
            <button
              type="button"
              disabled={isFetching}
              aria-pressed={
                appliedRange.from === daysAgoBangkok(6) && appliedRange.to === todayStr
              }
              onClick={() => applyRangeAndFetch(daysAgoBangkok(6), todayStr)}
              className={`brew-chip px-3 py-1 text-xs ${
                appliedRange.from === daysAgoBangkok(6) && appliedRange.to === todayStr
                  ? 'brew-chip--active'
                  : ''
              }`}
            >
              7 วันล่าสุด
            </button>
            <button
              type="button"
              disabled={isFetching}
              aria-pressed={
                appliedRange.from === daysAgoBangkok(29) && appliedRange.to === todayStr
              }
              onClick={() => applyRangeAndFetch(daysAgoBangkok(29), todayStr)}
              className={`brew-chip px-3 py-1 text-xs ${
                appliedRange.from === daysAgoBangkok(29) && appliedRange.to === todayStr
                  ? 'brew-chip--active'
                  : ''
              }`}
            >
              30 วันล่าสุด
            </button>
          </div>

          <form onSubmit={handleFilter} noValidate className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor="report-from" className="mb-1 block text-xs font-semibold text-[#30231D]">
                ตั้งแต่วันที่
              </label>
              <input
                id="report-from"
                type="date"
                value={fromInput}
                onChange={(e) => setFromInput(e.target.value)}
                className="brew-input"
              />
            </div>
            <div>
              <label htmlFor="report-to" className="mb-1 block text-xs font-semibold text-[#30231D]">
                ถึงวันที่
              </label>
              <input
                id="report-to"
                type="date"
                value={toInput}
                onChange={(e) => setToInput(e.target.value)}
                className="brew-input"
              />
            </div>
            <button
              type="submit"
              disabled={isFetching}
              aria-busy={isFetching}
              className="brew-btn brew-btn--primary text-sm"
            >
              {isFetching ? <Spinner /> : null}
              <span>{isFetching ? 'กำลังดึงรายงาน...' : 'ดึงรายงาน'}</span>
            </button>
            {report ? (
              <button
                type="button"
                onClick={handleExportCsv}
                className="brew-btn brew-btn--secondary text-sm"
              >
                ส่งออก CSV
              </button>
            ) : null}
          </form>
        </div>
      </div>

      {filterError ? (
        <div
          key={filterErrorPulse}
          role="alert"
          className="brew-alert brew-alert--error brew-shake text-sm"
        >
          <span>{filterError}</span>
        </div>
      ) : null}

      {salesStatus === 'error' && salesError && (
        <ErrorState message={salesError} onRetry={retrySales} />
      )}

      {salesStatus === 'loading' ? (
        <div role="status" className="brew-state-box">
          <Spinner />
          <span>กำลังโหลดรายงานยอดขาย...</span>
        </div>
      ) : null}

      {salesStatus === 'success' && report ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#CFC4B6] bg-white p-5 shadow-2xs">
              <p className="brew-meta m-0">ออเดอร์ที่ส่งมอบแล้ว</p>
              <p className="m-0 mt-1 text-2xl font-bold text-[#39251F]">
                {report.completedOrders} ออเดอร์
              </p>
            </div>
            <div className="rounded-2xl border border-[#CFC4B6] bg-white p-5 shadow-2xs">
              <p className="brew-meta m-0">ยอดขายรวม</p>
              <p className="m-0 mt-1 text-2xl font-bold text-[#39251F]">
                {formatThb(report.grossSales)}
              </p>
            </div>
            <div className="rounded-2xl border border-[#CFC4B6] bg-white p-5 shadow-2xs">
              <p className="brew-meta m-0">ยอดขายสุทธิหลังหักคืนเงิน</p>
              <p className="m-0 mt-1 text-2xl font-bold text-[#166534]">
                {formatThb(report.netSales)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="space-y-3 overflow-x-auto rounded-2xl border border-[#CFC4B6] bg-white p-5 shadow-2xs">
              <h2 className="m-0 text-base font-bold text-[#30231D]">
                เมนูขายดี
              </h2>
              {report.topMenus.length === 0 ? (
                <p className="brew-meta m-0">ยังไม่มีข้อมูลยอดขายเมนูในช่วงวันที่เลือก</p>
              ) : (
                <>
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#CFC4B6] bg-[#EFE8DC]">
                        <th className="p-2">เมนู</th>
                        <th className="p-2 text-right">จำนวนแก้ว</th>
                        <th className="p-2 text-right">ยอดขาย</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.topMenus.map((menu) => (
                        <tr
                          key={menu.productName}
                          className="border-b border-[#DED6CC]/50"
                        >
                          <td className="p-2 font-semibold">{menu.productName}</td>
                          <td className="p-2 text-right">{menu.quantity}</td>
                          <td className="p-2 text-right font-semibold text-[#39251F]">
                            {formatThb(menu.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <Pagination
                    page={report.page}
                    size={report.size}
                    totalElements={report.totalElements}
                    onPageChange={(next) => setSalesPage(Math.max(0, next))}
                    ariaLabel="เปลี่ยนหน้าเมนูขายดี"
                  />
                </>
              )}
            </div>

            <div className="space-y-3 overflow-x-auto rounded-2xl border border-[#CFC4B6] bg-white p-5 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="m-0 text-base font-bold text-[#30231D]">
                  วัตถุดิบใกล้หมดสต็อก
                </h2>
                <span
                  className={`brew-badge ${
                    report.lowStockIngredients.length > 0
                      ? 'brew-badge--warning'
                      : 'brew-badge--success'
                  }`}
                >
                  {report.lowStockIngredients.length > 0
                    ? `${report.lowStockIngredients.length} รายการ`
                    : 'สต็อกปกติ'}
                </span>
              </div>
              {report.lowStockIngredients.length === 0 ? (
                <p className="brew-meta m-0">
                  ไม่มีวัตถุดิบต่ำกว่าเกณฑ์แจ้งเตือนในขณะนี้
                </p>
              ) : (
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#CFC4B6] bg-[#EFE8DC]">
                      <th className="p-2">วัตถุดิบ</th>
                      <th className="p-2 text-right">พร้อมใช้</th>
                      <th className="p-2 text-right">เกณฑ์เตือน</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.lowStockIngredients.map((ing) => (
                      <tr key={ing.id} className="border-b border-[#DED6CC]/50">
                        <td className="p-2 font-semibold">{ing.name}</td>
                        <td className="p-2 text-right font-semibold text-[#92400E]">
                          {ing.available} {ing.unit}
                        </td>
                        <td className="p-2 text-right brew-meta">
                          {ing.lowStockThreshold} {ing.unit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <div className="space-y-3 overflow-x-auto rounded-2xl border border-[#CFC4B6] bg-white p-5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 text-base font-bold text-[#30231D]">
            ประวัติการทำงานในระบบ
          </h2>
          <button
            type="button"
            disabled={auditStatus === 'loading'}
            aria-busy={auditStatus === 'loading'}
            onClick={retryAudit}
            className="brew-btn brew-btn--secondary px-3.5 text-xs"
          >
            {auditStatus === 'loading' ? <Spinner /> : null}
            <span>รีเฟรชประวัติ</span>
          </button>
        </div>

        {auditStatus === 'loading' ? (
          <div role="status" className="brew-state-box">
            กำลังโหลดประวัติการทำงาน...
          </div>
        ) : auditStatus === 'error' && auditError ? (
          <ErrorState message={auditError} onRetry={retryAudit} />
        ) : logs.length === 0 ? (
          <EmptyState
            title="ยังไม่มีประวัติการแก้ไขข้อมูล"
            description="รายการปรับปรุงเมนูและสต็อกจะถูกบันทึกไว้ที่นี่โดยอัตโนมัติ"
          />
        ) : (
          <>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#CFC4B6] bg-[#EFE8DC]">
                  <th className="p-2">วัน-เวลา</th>
                  <th className="p-2">รายการที่ทำ</th>
                  <th className="p-2">ข้อมูลที่เกี่ยวข้อง</th>
                  <th className="p-2">ผู้ดำเนินการ</th>
                  <th className="p-2">รายละเอียด</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-b border-[#DED6CC]/50">
                    <td className="p-2 whitespace-nowrap">
                      {formatBangkokDateTime(log.createdAt)}
                    </td>
                    <td className="p-2 font-semibold">{log.action}</td>
                    <td className="p-2">
                      {log.entityType}{' '}
                      {log.entityId ? (
                        <span className="brew-trace-code">{log.entityId.slice(0, 8)}</span>
                      ) : (
                        ''
                      )}
                    </td>
                    <td className="p-2">{log.actorName ?? log.actorId ?? '-'}</td>
                    <td className="p-2 brew-meta">{log.details ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {auditData ? (
              <Pagination
                page={auditData.page}
                size={auditData.size}
                totalElements={auditData.totalElements}
                onPageChange={(next) => setAuditPage(Math.max(0, next))}
                ariaLabel="เปลี่ยนหน้า Audit Logs"
              />
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
