import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getProducts } from '../lib/api/products';
import { ApiClientError } from '../lib/api/client';
import type { Product } from '../lib/api/types';
import {
  EmptyState,
  ErrorState,
  LoadingMenuSkeleton,
} from '../components/AsyncState';

import { ProductCard } from '../components/ProductCard';

interface FeaturedState {
  status: 'loading' | 'success' | 'error';
  items: Product[];
  error?: { message: string; code?: string; traceId?: string };
}

export function HomePage() {
  const [state, setState] = useState<FeaturedState>({
    status: 'loading',
    items: [],
  });
  const [selectedCategory, setSelectedCategory] = useState('');
  const [query, setQuery] = useState('');
  const [reloadTick, setReloadTick] = useState(0);

  const retry = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setState((prev) => ({ ...prev, status: 'loading', error: undefined }));

    getProducts({ page: 0, size: 9, signal: controller.signal })
      .then((data) => {
        setState({
          status: 'success',
          items: data.content,
        });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        if (error instanceof ApiClientError) {
          setState({
            status: 'error',
            items: [],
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
          items: [],
          error: {
            message: 'ไม่สามารถโหลดเมนูแนะนำได้ กรุณาลองใหม่อีกครั้ง',
          },
        });
      });

    return () => controller.abort();
  }, [reloadTick]);

  const categories = useMemo(
    () => [
      ...new Set(
        state.items
          .map((item) => item.categoryName)
          .filter((name): name is string => Boolean(name))
      ),
    ],
    [state.items]
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.items.filter((item) => {
      if (selectedCategory && item.categoryName !== selectedCategory) return false;
      if (!q) return true;
      const haystack = `${item.name} ${item.sku ?? ''} ${item.categoryName ?? ''} ${item.description ?? ''} ${item.ingredients ?? ''}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [state.items, selectedCategory, query]);

  return (
    <div className="space-y-8 pb-6">
      <section className="brew-hero" aria-labelledby="hero-heading">
        <div className="brew-hero-inner">
          <span className="brew-hero-eyebrow">SPECIALTY COFFEE &amp; TEA</span>
          <h1 id="hero-heading" className="brew-display-title">
            Freshly brewed,
            <br />
            made for <em>your day.</em>
          </h1>
          <p className="brew-hero-subtitle">
            เครื่องดื่มแก้วโปรด ชงสดทุกออเดอร์ สั่งล่วงหน้าแล้วรับที่ร้าน
          </p>
          <Link to="/menu" className="brew-hero-cta">
            สั่งเลย
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </Link>
          <HeroStamp />
        </div>
      </section>

      <section aria-labelledby="featured-menu-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="featured-menu-heading" className="brew-section-title">
              เมนูแนะนำ
            </h2>
            <p className="brew-meta m-0 mt-1">
              {state.status === 'success' && state.items.length > 0
                ? `แสดง ${filteredItems.length} จาก ${state.items.length} เมนู · เลือกปรับความหวานและขนาดได้ทุกแก้ว`
                : 'เลือกดูรสชาติและปรับความหวานได้ตามใจ'}
            </p>
          </div>

          <Link to="/menu" className="brew-text-link">
            ดูเมนูทั้งหมด <span aria-hidden="true">→</span>
          </Link>
        </div>

        {state.status === 'success' && state.items.length > 0 && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="brew-search-wrap max-w-full sm:max-w-[340px]">
              <label htmlFor="home-menu-search" className="brew-sr-only">
                ค้นหาเมนูในหน้าแรก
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
                id="home-menu-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหาชื่อเมนู รสชาติ หรือรหัส SKU"
                className="brew-input brew-input--search"
              />
            </div>

            {categories.length > 0 && (
              <div className="brew-chips" role="group" aria-label="หมวดหมู่เมนูหน้าแรก">
                <button
                  type="button"
                  aria-pressed={selectedCategory === ''}
                  onClick={() => setSelectedCategory('')}
                  className={`brew-chip ${selectedCategory === '' ? 'brew-chip--active' : ''}`}
                >
                  ทั้งหมด
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={selectedCategory === cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`brew-chip ${selectedCategory === cat ? 'brew-chip--active' : ''}`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {state.status === 'loading' && <LoadingMenuSkeleton count={9} />}

        {state.status === 'error' && state.error && (
          <ErrorState
            message={state.error.message}
            code={state.error.code}
            traceId={state.error.traceId}
            onRetry={retry}
          />
        )}

        {state.status === 'success' && state.items.length === 0 && (
          <EmptyState
            title="ยังไม่มีเมนูแนะนำในขณะนี้"
            description="กรุณาลองตรวจสอบอีกครั้งเมื่อทางร้านเพิ่มรายการสินค้าในระบบ"
          />
        )}

        {state.status === 'success' && state.items.length > 0 && filteredItems.length === 0 && (
          <EmptyState
            title="ไม่พบเมนูที่ตรงกับเงื่อนไข"
            description="ลองล้างคำค้นหาหรือเลือกดูทุกหมวดหมู่"
            actionLabel="แสดงเมนูทั้งหมด"
            onAction={() => {
              setQuery('');
              setSelectedCategory('');
            }}
          />
        )}

        {state.status === 'success' && filteredItems.length > 0 && (
          <div className="brew-catalog-grid">
            {filteredItems.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

/** Rotating "BREWSPACE COFFEE" stamp from the Figma hero. Decorative only. */
function HeroStamp() {
  return (
    <svg className="brew-hero-stamp" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <defs>
        <path id="brew-stamp-circle" d="M60 60m-44 0a44 44 0 1 1 88 0a44 44 0 1 1-88 0" />
      </defs>
      <circle cx="60" cy="60" r="57" stroke="currentColor" fill="none" />
      <circle cx="60" cy="60" r="37" stroke="currentColor" fill="none" />
      <text fill="currentColor" fontSize="10" fontWeight="600" letterSpacing="1.9">
        <textPath href="#brew-stamp-circle" textLength="275">
          BREWSPACE COFFEE • BANGKOK THAILAND •{' '}
        </textPath>
      </text>
      <g
        transform="translate(41 40) scale(1.625)"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M10.165 6.598C9.954 7.478 9.64 8.36 9 9c-.64.64-1.521.954-2.402 1.165A6 6 0 0 0 8 22c7.732 0 14-6.268 14-14a6 6 0 0 0-11.835-1.402Z" />
        <path d="M5.341 10.62a4 4 0 1 0 5.279-5.28" />
      </g>
    </svg>
  );
}
