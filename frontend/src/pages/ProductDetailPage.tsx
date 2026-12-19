import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMvpNotice } from '../app/Layout';
import { useAuth } from '../features/auth/AuthContext';
import { addCartItem } from '../lib/api/cart';
import { ApiClientError } from '../lib/api/client';
import { getProductById } from '../lib/api/products';
import type { Product } from '../lib/api/types';
import { formatThb } from '../lib/utils/currency';
import { ErrorState, LoadingDetailSkeleton } from '../components/AsyncState';
import { DrinkIllustration } from '../components/DrinkIllustration';
import { Spinner } from '../components/Spinner';
import { StatusBadge } from '../components/StatusBadge';

interface DetailState {
  status: 'loading' | 'success' | 'not_found' | 'error';
  product: Product | null;
  error?: { message: string; code?: string; traceId?: string };
}

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const { announce, showToast } = useMvpNotice();

  const [reloadTick, setReloadTick] = useState(0);
  const [state, setState] = useState<DetailState>({
    status: 'loading',
    product: null,
  });

  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(
    undefined
  );
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [feedbackPulse, setFeedbackPulse] = useState(0);
  const [cartFeedback, setCartFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);

  const retry = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
      });
    }
  }, [id]);

  useEffect(() => {
    if (!id) {
      setState({
        status: 'not_found',
        product: null,
        error: { message: 'ลิงก์เมนูไม่ถูกต้อง' },
      });
      return;
    }

    const controller = new AbortController();
    setState({ status: 'loading', product: null });
    setCartFeedback(null);
    setQuantity(1);

    getProductById(id, controller.signal)
      .then((product) => {
        setState({
          status: 'success',
          product,
        });
        const firstAvailableVariant =
          product.variants?.find((v) => v.available) ?? product.variants?.[0];
        setSelectedVariantId(firstAvailableVariant?.id);
        setSelectedOptions({});
        announce(`กำลังแสดงรายละเอียด ${product.name}`);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        if (error instanceof ApiClientError) {
          if (error.status === 404) {
            setState({
              status: 'not_found',
              product: null,
              error: {
                message: error.message,
                code: error.code,
                traceId: error.traceId,
              },
            });
            announce('ไม่พบสินค้าที่ระบุ');
            return;
          }
          setState({
            status: 'error',
            product: null,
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
          product: null,
          error: {
            message: 'ไม่สามารถโหลดรายละเอียดสินค้าได้ กรุณาลองใหม่อีกครั้ง',
          },
        });
      });

    return () => controller.abort();
  }, [id, reloadTick, announce]);

  const activeVariant = useMemo(() => {
    if (!state.product?.variants?.length) return undefined;
    return (
      state.product.variants.find((v) => v.id === selectedVariantId) ??
      state.product.variants[0]
    );
  }, [state.product, selectedVariantId]);

  const priceBreakdown = useMemo(() => {
    if (!state.product) return { basePrice: 0, extra: 0, unitPrice: 0 };
    const basePrice = activeVariant ? activeVariant.price : state.product.price;
    const chosenIds = new Set(Object.values(selectedOptions).flat());
    let extra = 0;
    for (const group of state.product.optionGroups ?? []) {
      for (const val of group.values) {
        if (chosenIds.has(val.id)) {
          extra += val.extraPrice;
        }
      }
    }
    return { basePrice, extra, unitPrice: basePrice + extra };
  }, [state.product, activeVariant, selectedOptions]);

  const estimatedTotal = priceBreakdown.unitPrice * quantity;

  const handleToggleOption = (
    groupId: string,
    optionId: string,
    maxChoices: number
  ) => {
    setSelectedOptions((prev) => {
      const current = prev[groupId] ?? [];
      if (maxChoices <= 1) {
        return {
          ...prev,
          [groupId]: current.includes(optionId) ? [] : [optionId],
        };
      }
      if (current.includes(optionId)) {
        return {
          ...prev,
          [groupId]: current.filter((item) => item !== optionId),
        };
      }
      if (current.length >= maxChoices) {
        return prev;
      }
      return {
        ...prev,
        [groupId]: [...current, optionId],
      };
    });
  };

  const isVariantUnavailable = Boolean(activeVariant && !activeVariant.available);

  const handleAddToCart = async () => {
    if (!state.product || !state.product.available || isVariantUnavailable || addingToCart) {
      return;
    }

    if (!isAuthenticated) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }

    for (const group of state.product.optionGroups ?? []) {
      const chosenCount = (selectedOptions[group.id] ?? []).length;
      if (chosenCount < group.minChoices) {
        setFeedbackPulse((p) => p + 1);
        setCartFeedback({
          kind: 'error',
          message: `กรุณาเลือก "${group.name}" อย่างน้อย ${group.minChoices} รายการ`,
        });
        showToast(`กรุณาเลือก ${group.name} ก่อนเพิ่มลงตะกร้า`, 'error');
        return;
      }
      if (chosenCount > group.maxChoices) {
        setFeedbackPulse((p) => p + 1);
        setCartFeedback({
          kind: 'error',
          message: `เลือก "${group.name}" ได้ไม่เกิน ${group.maxChoices} รายการ`,
        });
        return;
      }
    }

    setAddingToCart(true);
    setCartFeedback(null);
    try {
      const optionIds = Object.values(selectedOptions).flat();
      await addCartItem({
        productId: state.product.id,
        variantId: activeVariant?.id,
        quantity,
        optionIds,
      });
      const msg = `เพิ่ม ${state.product.name} (${quantity} แก้ว) ลงตะกร้าแล้ว`;
      setFeedbackPulse((p) => p + 1);
      setCartFeedback({ kind: 'success', message: msg });
      setJustAdded(true);
      showToast('เพิ่มลงตะกร้าเรียบร้อย', 'success');
      window.setTimeout(() => setJustAdded(false), 1400);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        navigate('/login', { state: { from: location.pathname } });
        return;
      }
      setFeedbackPulse((p) => p + 1);
      setCartFeedback({
        kind: 'error',
        message:
          err instanceof ApiClientError
            ? err.message
            : 'ไม่สามารถเพิ่มสินค้าลงตะกร้าได้ กรุณาลองใหม่อีกครั้ง',
      });
    } finally {
      setAddingToCart(false);
    }
  };

  return (
    <div className="space-y-4 pb-8">
      <nav aria-label="ตำแหน่งปัจจุบัน" className="brew-breadcrumb">
        <Link to="/menu" className="brew-back-link">
          ← กลับไปหน้าเมนู
        </Link>
        {state.status === 'success' && state.product ? (
          <>
            <span aria-hidden="true">/</span>
            <span>{state.product.name}</span>
          </>
        ) : state.status === 'not_found' ? (
          <>
            <span aria-hidden="true">/</span>
            <span>ไม่พบสินค้า</span>
          </>
        ) : null}
      </nav>

      {state.status === 'loading' && <LoadingDetailSkeleton />}

      {state.status === 'not_found' && (
        <section role="alert" className="brew-state-box">
          <span className="brew-badge brew-badge--error">ไม่พบเมนูที่ค้นหา</span>
          <h1 className="m-0 text-2xl font-bold text-[#241C18]">
            {state.error?.message || 'ไม่พบสินค้าที่คุณต้องการ'}
          </h1>
          <p className="brew-meta m-0 max-w-[50ch]">
            เมนูนี้อาจไม่มีจำหน่ายแล้ว ลองเลือกเครื่องดื่มแก้วอื่นจากหน้าเมนูได้เลย
          </p>
          {(state.error?.code || state.error?.traceId) && (
            <div className="flex flex-wrap justify-center gap-2">
              {state.error.code ? (
                <span className="brew-trace-code">code: {state.error.code}</span>
              ) : null}
              {state.error.traceId ? (
                <span className="brew-trace-code">traceId: {state.error.traceId}</span>
              ) : null}
            </div>
          )}
          <div className="mt-2">
            <Link to="/menu" className="brew-btn brew-btn--primary text-sm">
              กลับไปหน้าเมนูทั้งหมด
            </Link>
          </div>
        </section>
      )}

      {state.status === 'error' && state.error && (
        <ErrorState
          message={state.error.message}
          code={state.error.code}
          traceId={state.error.traceId}
          onRetry={retry}
          backToMenu
        />
      )}

      {state.status === 'success' && state.product && (
        <article
          className="brew-detail-layout"
          aria-labelledby="detail-product-name"
        >
          <div className="brew-detail-media">
            {state.product.imageUrl ? <img src={state.product.imageUrl} alt={state.product.name} className="h-full w-full object-cover" /> : <DrinkIllustration name={state.product.name} large />}
          </div>

          <div className="brew-detail-panel">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge available={state.product.available} />
              {state.product.categoryName && (
                <span className="brew-badge brew-badge--neutral">
                  หมวด{state.product.categoryName}
                </span>
              )}
              {state.product.sku && (
                <span className="brew-trace-code">รหัสสินค้า {state.product.sku}</span>
              )}
            </div>

            <h1 id="detail-product-name" className="brew-detail-title">
              {state.product.name}
            </h1>

            <div className="brew-detail-price">
              {formatThb(activeVariant ? activeVariant.price : state.product.price)}
            </div>

            <p className="m-0 leading-relaxed text-[#30231D]">
              {state.product.description?.trim() ||
                'ชงสดใหม่ทุกแก้ว เลือกปรับความหวานและขนาดได้ตามชอบ'}
            </p>

            <dl className="brew-menu-facts">
              <dt>ส่วนผสม</dt><dd>{state.product.ingredients || 'สอบถามส่วนผสมได้ที่หน้าร้าน'}</dd>
              <dt>สารก่อภูมิแพ้</dt><dd>{state.product.allergens || 'ไม่มีข้อมูลสารก่อภูมิแพ้หลัก (สอบถามบาริสต้าเพิ่มเติมได้)'}</dd>
            </dl>
            <hr className="brew-detail-divider" />

            {state.product.variants && state.product.variants.length > 0 ? (
              <div className="space-y-2">
                <p className="m-0 text-sm font-semibold text-[#30231D]">เลือกขนาดแก้ว</p>
                <div className="brew-chips" role="group" aria-label="เลือกขนาดสินค้า">
                  {state.product.variants.map((variant) => {
                    const selected = activeVariant?.id === variant.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        disabled={!variant.available}
                        aria-pressed={selected}
                        onClick={() => setSelectedVariantId(variant.id)}
                        className={`brew-chip ${selected ? 'brew-chip--active' : ''}`}
                      >
                        {variant.name} ({formatThb(variant.price)}){variant.price > state.product!.price && ` (+${formatThb(variant.price - state.product!.price)})`}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {(state.product.optionGroups ?? []).map((group) => {
              const selectedIds = selectedOptions[group.id] ?? [];
              return (
                <div key={group.id} className="space-y-2">
                  <p className="m-0 text-sm font-semibold text-[#30231D]">
                    {group.name}{' '}
                    <span className="brew-meta font-normal">
                      {group.minChoices === 1 && group.maxChoices === 1
                        ? '(เลือก 1 รายการ)'
                        : group.minChoices > 0
                          ? `(เลือกอย่างน้อย ${group.minChoices} รายการ)`
                          : `(เลือกเพิ่มได้สูงสุด ${group.maxChoices} รายการ)`}
                    </span>
                  </p>
                  <div className="brew-chips" role="group" aria-label={group.name}>
                    {group.values.map((val) => {
                      const pressed = selectedIds.includes(val.id);
                      return (
                        <button
                          key={val.id}
                          type="button"
                          aria-pressed={pressed}
                          onClick={() =>
                            handleToggleOption(group.id, val.id, group.maxChoices)
                          }
                          className={`brew-chip ${pressed ? 'brew-chip--active' : ''}`}
                        >
                          {val.name}
                          {val.extraPrice > 0 ? ` (+${formatThb(val.extraPrice)})` : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-semibold text-[#241C18]">จำนวน:</span>
              <button
                type="button"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="ลดจำนวน"
                className="brew-btn brew-btn--secondary px-3 text-sm"
              >
                −
              </button>
              <span key={quantity} className="brew-qty-pop min-w-[2rem] text-center font-semibold">
                {quantity}
              </span>
              <button
                type="button"
                disabled={quantity >= 99}
                onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                aria-label="เพิ่มจำนวน"
                className="brew-btn brew-btn--secondary px-3 text-sm"
              >
                +
              </button>
              <span className="brew-meta">
                ยอดรวม {formatThb(estimatedTotal)}
              </span>
            </div>

            {cartFeedback ? (
              <div
                key={feedbackPulse}
                role={cartFeedback.kind === 'error' ? 'alert' : 'status'}
                className={`brew-alert ${
                  cartFeedback.kind === 'error'
                    ? 'brew-alert--error brew-shake'
                    : 'brew-alert--success'
                } text-sm`}
              >
                <span>{cartFeedback.message}</span>
                {cartFeedback.kind === 'success' ? (
                  <Link to="/cart" className="brew-btn brew-btn--primary text-xs">
                    ไปที่ตะกร้า
                  </Link>
                ) : null}
              </div>
            ) : null}

            {((state.product.variants?.length ?? 0) > 0 ||
              (state.product.optionGroups?.length ?? 0) > 0 ||
              quantity > 1) && (
              <div className="brew-option-preview text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="brew-meta">ราคาเครื่องดื่ม ({activeVariant?.name ?? 'ขนาดปกติ'})</span>
                  <span className="font-semibold text-[#30231D]">{formatThb(priceBreakdown.basePrice)}</span>
                </div>
                {priceBreakdown.extra > 0 && (
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                    <span className="brew-meta">ตัวเลือกเพิ่มเติม</span>
                    <span className="font-semibold text-[#39251F]">+{formatThb(priceBreakdown.extra)}</span>
                  </div>
                )}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#CFC4B6] pt-2">
                  <span className="font-semibold text-[#30231D]">รวมทั้งสิ้น ({quantity} แก้ว)</span>
                  <span className="font-bold text-[#39251F]">{formatThb(estimatedTotal)}</span>
                </div>
              </div>
            )}

            <div className="mt-2 flex flex-wrap gap-3">
              {state.product.available && !isVariantUnavailable ? (
                <button
                  type="button"
                  disabled={addingToCart}
                  aria-busy={addingToCart}
                  onClick={handleAddToCart}
                  className={`brew-btn brew-btn--primary text-sm ${
                    justAdded && !addingToCart ? 'brew-btn--success-flash' : ''
                  }`.trim()}
                >
                  {addingToCart ? <Spinner /> : null}
                  <span>
                    {addingToCart
                      ? 'กำลังเพิ่มลงตะกร้า...'
                      : justAdded
                        ? `✓ เพิ่มลงตะกร้า · ${formatThb(estimatedTotal)}`
                        : `เพิ่มลงตะกร้า · ${formatThb(estimatedTotal)}`}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="brew-btn brew-btn--secondary text-sm"
                >
                  สินค้าหมดชั่วคราว — ไม่สามารถสั่งได้
                </button>
              )}
              <Link to="/menu" className="brew-btn brew-btn--ghost text-sm">
                เลือกเมนูอื่น
              </Link>
            </div>


          </div>
        </article>
      )}
    </div>
  );
}

