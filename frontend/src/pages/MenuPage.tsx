import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getProducts } from '../lib/api/products';
import { ApiClientError } from '../lib/api/client';
import type { ProductPage } from '../lib/api/types';
import {
  EmptyState,
  ErrorState,
  LoadingMenuSkeleton,
} from '../components/AsyncState';
import { Pagination } from '../components/Pagination';
import { ProductCard } from '../components/ProductCard';

const PAGE_SIZE = 20;

type AvailabilityFilter = 'all' | 'available' | 'unavailable';

interface MenuState {
  status: 'loading' | 'success' | 'error';
  data: ProductPage | null;
  error?: { message: string; code?: string; traceId?: string };
}

function parsePageParam(raw: string | null): number {
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0) {
    return 0;
  }
  return parsed;
}

export function MenuPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = parsePageParam(searchParams.get('page'));

  const [query, setQuery] = useState(() => searchParams.get('q') ?? '');
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>('all');
  const [category, setCategory] = useState(() => searchParams.get('category') ?? '');
  const [reloadTick, setReloadTick] = useState(0);

  const [state, setState] = useState<MenuState>({
    status: 'loading',
    data: null,
  });

  const retry = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setState((prev) => ({ ...prev, status: 'loading', error: undefined }));

    (async () => {
      const first = await getProducts({ page: 0, size: PAGE_SIZE, signal: controller.signal });
      const content = [...first.content];
      for (let index = 1; index * first.size < first.totalElements; index++) {
        const next = await getProducts({ page: index, size: PAGE_SIZE, signal: controller.signal });
        content.push(...next.content);
      }
      return { ...first, content };
    })()
      .then((data) => {
        setState({
          status: 'success',
          data,
        });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        if (error instanceof ApiClientError) {
          setState({
            status: 'error',
            data: null,
            error: {
              message: error.message,
              code: error.code,
              traceId: error.traceId,
            },
          });
          return;
        }
        setState({
          status: 'error',
          data: null,
          error: {
            message: 'ไม่สามารถโหลดรายการเมนูได้ กรุณาลองใหม่อีกครั้ง',
          },
        });
      });

    return () => controller.abort();
  }, [reloadTick]);

  const handlePageChange = useCallback(
    (nextPage: number) => {
      setSearchParams({ page: String(Math.max(0, nextPage)) });
    },
    [setSearchParams]
  );

  const clearFilters = useCallback(() => {
    setQuery('');
    setCategory('');
    handlePageChange(0);
    setAvailabilityFilter('all');
  }, [handlePageChange]);

  const filteredItems = useMemo(() => {
    const items = state.data?.content ?? [];
    const normalizedQuery = query.trim().toLowerCase();

    return items.filter((item) => {
      if (category && item.categoryName !== category) return false;
      if (availabilityFilter === 'available' && !item.available) {
        return false;
      }
      if (availabilityFilter === 'unavailable' && item.available) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      const haystack = `${item.name} ${item.sku ?? ''} ${item.categoryName ?? ''} ${item.description || ''} ${item.ingredients ?? ''} ${item.allergens ?? ''}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [state.data, query, availabilityFilter, category]);

  const activePage = Math.min(page, Math.max(0, Math.ceil(filteredItems.length / PAGE_SIZE) - 1));
  const pageItems = filteredItems.slice(activePage * PAGE_SIZE, (activePage + 1) * PAGE_SIZE);
  const categories = [...new Set((state.data?.content ?? []).map(item => item.categoryName).filter((name): name is string => Boolean(name)))];

  const hasActiveFilter = Boolean(category) || query.trim().length > 0 || availabilityFilter !== 'all';

  return (
    <section aria-labelledby="menu-page-heading" className="py-6">
      <div className="mb-6 space-y-4" id="menu-section">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 id="menu-page-heading" className="brew-section-title">
              เมนูเครื่องดื่ม
            </h1>
            <p className="brew-meta m-0 mt-1" aria-live="polite">
              {state.status === 'success' && state.data
                ? `พบ ${filteredItems.length} เมนู${category ? ' · หมวด' + category : ''}`
                : 'เลือกเครื่องดื่มแก้วโปรด ปรับขนาดและความหวานได้ตามชอบ'}
            </p>
          </div>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
            <div className="brew-search-wrap sm:w-[300px]">
              <label htmlFor="menu-search" className="brew-sr-only">
                ค้นหาเมนูเครื่องดื่ม
              </label>
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                className="brew-search-icon"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <circle cx="9" cy="9" r="6" />
                <path d="M13.5 13.5L17 17" strokeLinecap="round" />
              </svg>
              <input
                id="menu-search"
                type="search"
                value={query}
                onChange={(event) => { setQuery(event.target.value); handlePageChange(0); }}
                placeholder="ค้นหาชื่อเมนู รสชาติ หรือรหัสสินค้า"
                className="brew-input brew-input--search"
              />
            </div>

            {categories.length > 0 && (
              <label className="brew-category-filter shrink-0 text-sm">
                <span>หมวดหมู่</span>
                <select
                  value={category}
                  onChange={(event) => {
                    setCategory(event.target.value);
                    handlePageChange(0);
                  }}
                  className="brew-input sm:w-[160px]"
                >
                  <option value="">ทุกหมวดหมู่</option>
                  {categories.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D8CEC0] bg-white p-3.5 shadow-2xs">
          {categories.length > 0 ? (
            <div className="brew-chips" role="group" aria-label="เลือกหมวดหมู่ด่วน">
              <button
                type="button"
                aria-pressed={category === ''}
                onClick={() => { setCategory(''); handlePageChange(0); }}
                className={`brew-chip ${category === '' ? 'brew-chip--active' : ''}`}
              >
                ทุกหมวดหมู่
              </button>
              {categories.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={category === name}
                  onClick={() => { setCategory(name); handlePageChange(0); }}
                  className={`brew-chip ${category === name ? 'brew-chip--active' : ''}`}
                >
                  {name}
                </button>
              ))}
            </div>
          ) : <div />}

          <div
            className="brew-chips"
            role="group"
            aria-label="กรองตามสถานะสินค้า"
          >
            <button
              type="button"
              aria-pressed={availabilityFilter === 'all'}
              onClick={() => setAvailabilityFilter('all')}
              className={`brew-chip ${
                availabilityFilter === 'all' ? 'brew-chip--active' : ''
              }`}
            >
              ทั้งหมด
            </button>
            <button
              type="button"
              aria-pressed={availabilityFilter === 'available'}
              onClick={() => setAvailabilityFilter('available')}
              className={`brew-chip ${
                availabilityFilter === 'available' ? 'brew-chip--active' : ''
              }`}
            >
              พร้อมสั่ง
            </button>
            <button
              type="button"
              aria-pressed={availabilityFilter === 'unavailable'}
              onClick={() => setAvailabilityFilter('unavailable')}
              className={`brew-chip ${
                availabilityFilter === 'unavailable' ? 'brew-chip--active' : ''
              }`}
            >
              สินค้าหมดชั่วคราว
            </button>
          </div>
        </div>
      </div>

      {state.status === 'loading' && <LoadingMenuSkeleton count={6} />}

      {state.status === 'error' && state.error && (
        <ErrorState
          message={state.error.message}
          code={state.error.code}
          traceId={state.error.traceId}
          onRetry={retry}
        />
      )}

      {state.status === 'success' && state.data && state.data.content.length === 0 && (
        <EmptyState
          title="ไม่พบเมนูที่ตรงกับเงื่อนไข"
          description="ยังไม่มีรายการสินค้าในระบบขณะนี้ กรุณากดรีเฟรชเพื่อตรวจสอบอีกครั้ง"
          actionLabel="รีเฟรชเมนู"
          onAction={retry}
        />
      )}

      {state.status === 'success' &&
        state.data &&
        state.data.content.length > 0 &&
        filteredItems.length === 0 && (
          <EmptyState
            title="ไม่พบเมนูที่ตรงกับเงื่อนไข"
            description="ลองเปลี่ยนคำค้นหาหรือเลือกดูเมนูทั้งหมดของร้าน"
            actionLabel={hasActiveFilter ? 'ล้างคำค้นหาและตัวกรอง' : undefined}
            onAction={hasActiveFilter ? clearFilters : undefined}
          />
        )}

      {state.status === 'success' && state.data && filteredItems.length > 0 && (
        <>
          <div className="brew-catalog-grid">
            {pageItems.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          <Pagination
            page={activePage}
            size={PAGE_SIZE}
            totalElements={filteredItems.length}
            onPageChange={handlePageChange}
          />
        </>
      )}
    </section>
  );
}
