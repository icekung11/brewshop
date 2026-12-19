import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { useMvpNotice } from '../app/Layout';
import {
  adjustInventory,
  createAdminIngredient,
  createAdminProduct,
  deleteAdminProduct,
  getAdminIngredients,
  getSystemCacheStatus,
  updateAdminProduct,
  uploadAdminMedia,
} from '../lib/api/admin';
import { ApiClientError } from '../lib/api/client';
import { getProducts } from '../lib/api/products';
import type {
  CacheStatus,
  Ingredient,
  Product,
  ProductPage,
} from '../lib/api/types';
import { formatThb } from '../lib/utils/currency';
import { EmptyState, ErrorState } from '../components/AsyncState';
import { DrinkIllustration } from '../components/DrinkIllustration';
import { Pagination } from '../components/Pagination';
import { Spinner } from '../components/Spinner';
import { StatusBadge } from '../components/StatusBadge';

type AdminTab = 'products' | 'inventory';

const ADMIN_PRODUCT_PAGE_SIZE = 20;
const CATEGORY_OPTIONS = ['กาแฟ', 'ชา', 'อื่น ๆ'] as const;

const SAMPLE_CAFE_PHOTOS = [
  { label: 'ลาเต้เย็น', url: '/images/iced-latte.jpg' },
  { label: 'อเมริกาโนเย็น', url: '/images/iced-americano.jpg' },
  { label: 'มอคค่าเย็น', url: '/images/iced-mocha.jpg' },
  { label: 'มัทฉะลาเต้', url: '/images/matcha.jpg' },
  { label: 'ชาไทยเย็น', url: '/images/thai-tea.jpg' },
  { label: 'ชามะนาว', url: '/images/lemon-tea.jpg' },
  { label: 'ชาพีช', url: '/images/peach-tea.jpg' },
  { label: 'โกโก้เย็น', url: '/images/iced-cocoa.jpg' },
  { label: 'ครัวซองต์', url: '/images/butter-croissant.jpg' },
] as const;

export function AdminDashboardPage() {
  const { showToast } = useMvpNotice();
  const [tab, setTab] = useState<AdminTab>('products');
  const [cacheStatus, setCacheStatus] = useState<CacheStatus | null>(null);

  // Products state
  const [prodPage, setProdPage] = useState(0);
  const [productsData, setProductsData] = useState<ProductPage | null>(null);
  const [prodStatus, setProdStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [prodLoadError, setProdLoadError] = useState<string | null>(null);
  const [prodFeedback, setProdFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [prodPulse, setProdPulse] = useState(0);
  const [prodSearch, setProdSearch] = useState('');
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPrice, setNewPrice] = useState('85');
  const [newCategory, setNewCategory] = useState<string>('กาแฟ');
  const [newIngredients, setNewIngredients] = useState('');
  const [newAllergens, setNewAllergens] = useState('');
  const [newImageUrl, setNewImageUrl] = useState<string>('/images/iced-latte.jpg');
  const [uploadingNewImage, setUploadingNewImage] = useState(false);
  const [savingProd, setSavingProd] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Edit product inline state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCategory, setEditCategory] = useState<string>('กาแฟ');
  const [editIngredients, setEditIngredients] = useState('');
  const [editAllergens, setEditAllergens] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [uploadingEditImage, setUploadingEditImage] = useState(false);

  // Inventory state
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [invStatus, setInvStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [invLoadError, setInvLoadError] = useState<string | null>(null);
  const [invFeedback, setInvFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [invPulse, setInvPulse] = useState(0);
  const [ingName, setIngName] = useState('');
  const [ingUnit, setIngUnit] = useState('g');
  const [ingCost, setIngCost] = useState('1');
  const [ingThreshold, setIngThreshold] = useState('100');
  const [adjIngId, setAdjIngId] = useState('');
  const [adjKind, setAdjKind] = useState<'RECEIVE' | 'ADJUST'>('RECEIVE');
  const [adjAmount, setAdjAmount] = useState('100');
  const [adjReason, setAdjReason] = useState('รับวัตถุดิบเข้าคลัง');
  const [savingInv, setSavingInv] = useState(false);
  const [invAction, setInvAction] = useState<'create' | 'adjust' | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getSystemCacheStatus(controller.signal)
      .then((status) => setCacheStatus(status))
      .catch(() => {
        // Optional diagnostic badge; ignore in mock environments
      });
    return () => controller.abort();
  }, []);

  const loadProducts = useCallback(
    (signal?: AbortSignal) => {
      setProdStatus('loading');
      setProdLoadError(null);
      getProducts({ page: prodPage, size: ADMIN_PRODUCT_PAGE_SIZE, signal })
        .then((res) => {
          setProductsData(res);
          setProdStatus('success');
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setProdLoadError(
            err instanceof ApiClientError ? err.message : 'ไม่สามารถโหลดเมนูสินค้าได้'
          );
          setProdStatus('error');
        });
    },
    [prodPage]
  );

  const loadIngredients = useCallback((signal?: AbortSignal) => {
    setInvStatus('loading');
    setInvLoadError(null);
    getAdminIngredients(signal)
      .then((list) => {
        setIngredients(list);
        setAdjIngId((prev) => {
          if (prev && list.some((item) => item.id === prev)) return prev;
          return list[0]?.id ?? '';
        });
        setInvStatus('success');
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setInvLoadError(
          err instanceof ApiClientError ? err.message : 'ไม่สามารถโหลดรายการวัตถุดิบได้'
        );
        setInvStatus('error');
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    if (tab === 'products') loadProducts(controller.signal);
    if (tab === 'inventory') loadIngredients(controller.signal);
    return () => controller.abort();
  }, [tab, loadProducts, loadIngredients]);

  const products = productsData?.content ?? [];

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) =>
      `${p.name} ${p.sku ?? ''} ${p.description ?? ''} ${p.ingredients ?? ''} ${p.allergens ?? ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [products, prodSearch]);

  const inventoryKpis = useMemo(() => {
    const lowStockCount = ingredients.filter(
      (i) => i.available <= i.lowStockThreshold
    ).length;
    const reservedCount = ingredients.filter((i) => i.reserved > 0).length;
    return {
      total: ingredients.length,
      lowStockCount,
      reservedCount,
    };
  }, [ingredients]);

  const handleUploadFile = async (
    event: ChangeEvent<HTMLInputElement>,
    target: 'new' | 'edit'
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (target === 'new') setUploadingNewImage(true);
    else setUploadingEditImage(true);
    setProdFeedback(null);

    try {
      const uploaded = await uploadAdminMedia(file);
      if (target === 'new') {
        setNewImageUrl(uploaded.imageUrl);
      } else {
        setEditImageUrl(uploaded.imageUrl);
      }
      showToast('อัปโหลดรูปภาพเรียบร้อยแล้ว', 'success');
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : 'อัปโหลดรูปภาพไม่สำเร็จ';
      setProdPulse((p) => p + 1);
      setProdFeedback({ kind: 'error', message: msg });
      showToast(msg, 'error');
    } finally {
      if (target === 'new') setUploadingNewImage(false);
      else setUploadingEditImage(false);
    }
  };

  const handleCreateProduct = async (e: FormEvent) => {
    e.preventDefault();
    const priceNum = Number(newPrice);
    if (!newName.trim() || !newDesc.trim() || !Number.isFinite(priceNum) || priceNum < 0) {
      setProdPulse((p) => p + 1);
      setProdFeedback({
        kind: 'error',
        message: 'กรุณาระบุชื่อ คำอธิบาย และราคาสินค้าที่ไม่ติดลบ',
      });
      return;
    }

    setSavingProd(true);
    setProdFeedback(null);
    try {
      const created = await createAdminProduct({
        name: newName.trim(),
        description: newDesc.trim(),
        price: priceNum,
        available: true,
        categoryName: newCategory,
        ingredients: newIngredients.trim() || null,
        allergens: newAllergens.trim() || null,
        imageUrl: newImageUrl.trim() || null,
      });
      setProductsData((prev) =>
        prev
          ? {
              ...prev,
              content: [created, ...prev.content],
              totalElements: prev.totalElements + 1,
            }
          : {
              content: [created],
              page: 0,
              size: ADMIN_PRODUCT_PAGE_SIZE,
              totalElements: 1,
            }
      );
      setNewName('');
      setNewDesc('');
      setNewIngredients('');
      setNewAllergens('');
      setProdPulse((p) => p + 1);
      setProdFeedback({
        kind: 'success',
        message: `เพิ่มเมนู "${created.name}" เรียบร้อยแล้ว`,
      });
      showToast(`เพิ่มเมนู ${created.name} แล้ว`, 'success');
    } catch (err) {
      setProdPulse((p) => p + 1);
      setProdFeedback({
        kind: 'error',
        message: err instanceof ApiClientError ? err.message : 'สร้างเมนูไม่สำเร็จ',
      });
    } finally {
      setSavingProd(false);
    }
  };

  const startEditProduct = (product: Product) => {
    setEditingId(product.id);
    setConfirmDeleteId(null);
    setEditName(product.name);
    setEditDesc(product.description ?? '');
    setEditPrice(String(product.price));
    setEditCategory(product.categoryName || 'กาแฟ');
    setEditIngredients(product.ingredients ?? '');
    setEditAllergens(product.allergens ?? '');
    setEditImageUrl(product.imageUrl ?? '');
    setProdFeedback(null);
  };

  const handleSaveEditProduct = async (productId: string) => {
    const priceNum = Number(editPrice);
    if (!editName.trim() || !editDesc.trim() || !Number.isFinite(priceNum) || priceNum < 0) {
      setProdPulse((p) => p + 1);
      setProdFeedback({
        kind: 'error',
        message: 'กรุณากรอกชื่อ คำอธิบาย และราคาที่ไม่ติดลบก่อนบันทึก',
      });
      return;
    }

    setSavingProd(true);
    setProdFeedback(null);
    try {
      const updated = await updateAdminProduct(productId, {
        name: editName.trim(),
        description: editDesc.trim(),
        price: priceNum,
        categoryName: editCategory,
        ingredients: editIngredients.trim(),
        allergens: editAllergens.trim(),
        imageUrl: editImageUrl.trim(),
      });
      setProductsData((prev) =>
        prev
          ? {
              ...prev,
              content: prev.content.map((p) => (p.id === productId ? updated : p)),
            }
          : prev
      );
      setEditingId(null);
      setProdPulse((p) => p + 1);
      setProdFeedback({
        kind: 'success',
        message: `บันทึกการแก้ไขเมนู "${updated.name}" เรียบร้อยแล้ว`,
      });
      showToast(`บันทึกเมนู ${updated.name} แล้ว`, 'success');
    } catch (err) {
      setProdPulse((p) => p + 1);
      setProdFeedback({
        kind: 'error',
        message: err instanceof ApiClientError ? err.message : 'แก้ไขเมนูไม่สำเร็จ',
      });
    } finally {
      setSavingProd(false);
    }
  };

  const handleToggleAvailability = async (product: Product) => {
    if (togglingId || deletingId) return;
    setTogglingId(product.id);
    setProdFeedback(null);
    try {
      const updated = await updateAdminProduct(product.id, {
        available: !product.available,
      });
      setProductsData((prev) =>
        prev
          ? {
              ...prev,
              content: prev.content.map((p) => (p.id === product.id ? updated : p)),
            }
          : prev
      );
      const msg = updated.available
        ? `เปิดจำหน่าย "${updated.name}" แล้ว`
        : `ระงับจำหน่ายชั่วคราว "${updated.name}" แล้ว`;
      setProdPulse((p) => p + 1);
      setProdFeedback({ kind: 'success', message: msg });
      showToast(msg, 'info');
    } catch (err) {
      setProdPulse((p) => p + 1);
      setProdFeedback({
        kind: 'error',
        message:
          err instanceof ApiClientError ? err.message : 'อัปเดตสถานะเมนูไม่สำเร็จ',
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (deletingId) return;
    setDeletingId(product.id);
    setProdFeedback(null);
    try {
      await deleteAdminProduct(product.id);
      setProductsData((prev) =>
        prev
          ? {
              ...prev,
              content: prev.content.filter((p) => p.id !== product.id),
              totalElements: Math.max(0, prev.totalElements - 1),
            }
          : prev
      );
      setConfirmDeleteId(null);
      const msg = `ลบเมนู "${product.name}" เรียบร้อยแล้ว`;
      setProdPulse((p) => p + 1);
      setProdFeedback({ kind: 'success', message: msg });
      showToast(msg, 'info');
    } catch (err) {
      setConfirmDeleteId(null);
      const msg =
        err instanceof ApiClientError ? err.message : 'ไม่สามารถลบเมนูได้';
      setProdPulse((p) => p + 1);
      setProdFeedback({ kind: 'error', message: msg });
      showToast(msg, 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleCreateIngredient = async (e: FormEvent) => {
    e.preventDefault();
    const costNum = Number(ingCost);
    const thresholdNum = Number(ingThreshold);
    if (
      !ingName.trim() ||
      !ingUnit.trim() ||
      !Number.isFinite(costNum) ||
      costNum < 0 ||
      !Number.isFinite(thresholdNum) ||
      thresholdNum < 0
    ) {
      setInvPulse((p) => p + 1);
      setInvFeedback({
        kind: 'error',
        message: 'กรุณากรอกชื่อวัตถุดิบ หน่วย ต้นทุน และจุดเตือนสต็อกต่ำที่ไม่ติดลบ',
      });
      return;
    }

    setSavingInv(true);
    setInvAction('create');
    setInvFeedback(null);
    try {
      const created = await createAdminIngredient({
        name: ingName.trim(),
        unit: ingUnit.trim(),
        unitCost: costNum,
        lowStockThreshold: thresholdNum,
      });
      setIngredients((prev) => [...prev, created]);
      setAdjIngId(created.id);
      setIngName('');
      setInvPulse((p) => p + 1);
      setInvFeedback({
        kind: 'success',
        message: `เพิ่มวัตถุดิบ "${created.name}" เรียบร้อยแล้ว`,
      });
      showToast(`เพิ่มวัตถุดิบ ${created.name} แล้ว`, 'success');
    } catch (err) {
      setInvPulse((p) => p + 1);
      setInvFeedback({
        kind: 'error',
        message: err instanceof ApiClientError ? err.message : 'เพิ่มวัตถุดิบไม่สำเร็จ',
      });
    } finally {
      setSavingInv(false);
      setInvAction(null);
    }
  };

  const handleAdjustStock = async (e: FormEvent) => {
    e.preventDefault();
    const amountNum = Number(adjAmount);
    if (!adjIngId || !Number.isFinite(amountNum) || amountNum === 0) {
      setInvPulse((p) => p + 1);
      setInvFeedback({
        kind: 'error',
        message: 'กรุณาเลือกวัตถุดิบและระบุจำนวนที่ไม่เท่ากับ 0',
      });
      return;
    }
    if (adjKind === 'RECEIVE' && amountNum < 0) {
      setInvPulse((p) => p + 1);
      setInvFeedback({
        kind: 'error',
        message: 'การรับเข้า (RECEIVE) ต้องระบุจำนวนมากกว่า 0',
      });
      return;
    }
    if (adjKind === 'ADJUST' && !adjReason.trim()) {
      setInvPulse((p) => p + 1);
      setInvFeedback({
        kind: 'error',
        message: 'กรุณาระบุเหตุผลสำหรับการปรับยอดสต็อก (ADJUST)',
      });
      return;
    }

    setSavingInv(true);
    setInvAction('adjust');
    setInvFeedback(null);
    try {
      const updated = await adjustInventory({
        ingredientId: adjIngId,
        kind: adjKind,
        amount: amountNum,
        reason: adjReason.trim(),
      });
      setIngredients((prev) =>
        prev.map((ing) => (ing.id === updated.id ? updated : ing))
      );
      setInvPulse((p) => p + 1);
      setInvFeedback({
        kind: 'success',
        message: `บันทึกเคลื่อนไหวสต็อก "${updated.name}" สำเร็จ (พร้อมใช้ ${updated.available} ${updated.unit})`,
      });
      showToast(`อัปเดตสต็อก ${updated.name} แล้ว`, 'success');
    } catch (err) {
      setInvPulse((p) => p + 1);
      setInvFeedback({
        kind: 'error',
        message: err instanceof ApiClientError ? err.message : 'ปรับสต็อกไม่สำเร็จ',
      });
    } finally {
      setSavingInv(false);
      setInvAction(null);
    }
  };

  return (
    <section aria-labelledby="admin-heading" className="space-y-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 id="admin-heading" className="brew-section-title">
              ระบบจัดการร้าน BrewSpace (Admin)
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
            จัดการรายการเมนู รูปภาพ ส่วนผสม สต็อกวัตถุดิบ และตรวจสอบคิวออเดอร์
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="หมวดจัดการร้าน" className="brew-chips">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'products'}
              onClick={() => setTab('products')}
              className={`brew-chip ${tab === 'products' ? 'brew-chip--active' : ''}`}
            >
              จัดการเมนู
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'inventory'}
              onClick={() => setTab('inventory')}
              className={`brew-chip ${tab === 'inventory' ? 'brew-chip--active' : ''}`}
            >
              วัตถุดิบและสต็อก
            </button>
          </div>
          <Link to="/staff" className="brew-btn brew-btn--secondary text-sm">
            ตรวจสอบคิวออเดอร์
          </Link>
        </div>
      </div>

      {tab === 'products' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateProduct}
            noValidate
            className="space-y-4 rounded-2xl border border-[#CFC4B6] bg-white p-5 shadow-2xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="m-0 text-base font-bold text-[#30231D]">เพิ่มเมนูเครื่องดื่มใหม่</h2>
              <span className="brew-meta text-xs">
                ระบุรูปภาพ รสชาติ ส่วนผสม และข้อมูลสารก่อภูมิแพ้ครบในจุดเดียว
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <div>
                <label htmlFor="prod-name" className="mb-1 block text-xs font-semibold text-[#30231D]">
                  ชื่อเมนูใหม่
                </label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  maxLength={120}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="เช่น คาราเมลมัคคิอาโต้"
                  className="brew-input"
                />
              </div>
              <div>
                <label htmlFor="prod-category" className="mb-1 block text-xs font-semibold text-[#30231D]">
                  หมวดหมู่
                </label>
                <select
                  id="prod-category"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="brew-input"
                >
                  {CATEGORY_OPTIONS.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="prod-desc" className="mb-1 block text-xs font-semibold text-[#30231D]">
                  คำอธิบายรสชาติ
                </label>
                <input
                  id="prod-desc"
                  type="text"
                  required
                  maxLength={2000}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="เช่น หอมเอสเปรสโซและซอสคาราเมล นุ่มละมุน"
                  className="brew-input"
                />
              </div>
              <div>
                <label htmlFor="prod-price" className="mb-1 block text-xs font-semibold text-[#30231D]">
                  ราคาเริ่มต้น (บาท)
                </label>
                <input
                  id="prod-price"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="brew-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="md:col-span-6">
                <label htmlFor="prod-ingredients" className="mb-1 block text-xs font-semibold text-[#30231D]">
                  ส่วนผสม
                </label>
                <input
                  id="prod-ingredients"
                  type="text"
                  maxLength={1000}
                  value={newIngredients}
                  onChange={(e) => setNewIngredients(e.target.value)}
                  placeholder="เช่น เอสเปรสโซ นมสด ซอสคาราเมล น้ำแข็ง"
                  className="brew-input"
                />
              </div>
              <div className="md:col-span-6">
                <label htmlFor="prod-allergens" className="mb-1 block text-xs font-semibold text-[#30231D]">
                  สารก่อภูมิแพ้
                </label>
                <input
                  id="prod-allergens"
                  type="text"
                  maxLength={500}
                  value={newAllergens}
                  onChange={(e) => setNewAllergens(e.target.value)}
                  placeholder="เช่น มีนม, มีข้าวสาลี (เว้นว่างหากไม่มี)"
                  className="brew-input"
                />
              </div>
            </div>

            <div className="rounded-xl border border-[#DED6CC] bg-[#FAF7F0] p-3.5">
              <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <div className="h-20 w-28 shrink-0 overflow-hidden rounded-lg border border-[#CFC4B6] bg-white">
                  {newImageUrl.trim() ? (
                    <img
                      src={newImageUrl}
                      alt="ตัวอย่างรูปเมนูใหม่"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <DrinkIllustration name={newName || 'เมนูใหม่'} />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="brew-btn brew-btn--secondary cursor-pointer px-3.5 py-1.5 text-xs">
                      {uploadingNewImage ? <Spinner /> : null}
                      <span>
                        {uploadingNewImage ? 'กำลังอัปโหลด...' : 'อัปโหลดรูปจากเครื่อง'}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        disabled={uploadingNewImage || savingProd}
                        onChange={(e) => handleUploadFile(e, 'new')}
                        className="sr-only"
                      />
                    </label>
                    <input
                      type="text"
                      aria-label="ลิงก์รูปภาพเมนูใหม่"
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      placeholder="หรือวางลิงก์รูป เช่น /images/iced-latte.jpg"
                      className="brew-input min-w-[200px] flex-1 text-xs"
                    />
                    {newImageUrl ? (
                      <button
                        type="button"
                        onClick={() => setNewImageUrl('')}
                        className="brew-btn brew-btn--ghost px-3 text-xs"
                      >
                        ไม่ใช้รูปถ่าย
                      </button>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#5C4F46]">
                      เลือกรูปตัวอย่างสไตล์ Figma:
                    </span>
                    {SAMPLE_CAFE_PHOTOS.map((sample) => {
                      const active = newImageUrl === sample.url;
                      return (
                        <button
                          key={sample.url}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setNewImageUrl(sample.url)}
                          className={`brew-chip px-2.5 py-1 text-xs ${
                            active ? 'brew-chip--active' : ''
                          }`}
                        >
                          {sample.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="shrink-0">
                  <button
                    type="submit"
                    disabled={savingProd || uploadingNewImage}
                    aria-busy={savingProd && editingId === null}
                    className="brew-btn brew-btn--primary text-sm"
                  >
                    {savingProd && editingId === null ? <Spinner /> : null}
                    <span>
                      {savingProd && editingId === null ? 'กำลังบันทึก...' : '+ เพิ่มเมนู'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </form>

          {prodFeedback ? (
            <div
              key={prodPulse}
              role={prodFeedback.kind === 'error' ? 'alert' : 'status'}
              className={`brew-alert ${
                prodFeedback.kind === 'error'
                  ? 'brew-alert--error brew-shake'
                  : 'brew-alert--success'
              } text-sm`}
            >
              <span>{prodFeedback.message}</span>
            </div>
          ) : null}

          {prodStatus === 'error' && prodLoadError && (
            <ErrorState message={prodLoadError} onRetry={() => loadProducts()} />
          )}

          {prodStatus === 'loading' ? (
            <div role="status" className="brew-state-box">
              กำลังโหลดรายการเมนู...
            </div>
          ) : prodStatus === 'success' && products.length === 0 ? (
            <EmptyState
              title="ยังไม่มีเมนูในระบบ"
              description="เพิ่มเมนูใหม่ด้วยแบบฟอร์มด้านบนเพื่อเริ่มจำหน่าย"
            />
          ) : prodStatus === 'success' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label htmlFor="admin-prod-search" className="brew-sr-only">
                  ค้นหาเมนูในตารางจัดการ
                </label>
                <input
                  id="admin-prod-search"
                  type="search"
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                  placeholder="ค้นหาชื่อ รหัส ส่วนผสม หรือคำอธิบายเมนู..."
                  className="brew-input max-w-sm"
                />
                <span className="brew-meta">
                  ทั้งหมด {productsData?.totalElements ?? products.length} เมนู
                </span>
              </div>

              {filteredProducts.length === 0 ? (
                <EmptyState
                  title="ไม่พบเมนูที่ตรงกับคำค้นหา"
                  description="ลองล้างคำค้นหาเพื่อดูรายการเมนูทั้งหมด"
                  actionLabel="ล้างคำค้นหา"
                  onAction={() => setProdSearch('')}
                />
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-[#CFC4B6] bg-white shadow-2xs">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#CFC4B6] bg-[#EFE8DC]">
                        <th className="p-3 whitespace-nowrap">รูป / รหัส</th>
                        <th className="p-3">ชื่อเมนู / หมวดหมู่</th>
                        <th className="p-3">คำอธิบายรสชาติ</th>
                        <th className="p-3">ส่วนผสม / สารก่อภูมิแพ้</th>
                        <th className="p-3">ราคา</th>
                        <th className="p-3">สถานะ</th>
                        <th className="p-3">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProducts.map((product) => {
                        const isEditing = editingId === product.id;
                        const previewUrl = isEditing ? editImageUrl : product.imageUrl;
                        return (
                          <tr
                            key={product.id}
                            className="border-b border-[#DED6CC]/60 align-top"
                          >
                            <td className="p-3">
                              <div className="space-y-1.5">
                                <div className="h-14 w-20 overflow-hidden rounded-lg border border-[#CFC4B6] bg-[#FAF7F0]">
                                  {previewUrl ? (
                                    <img
                                      src={previewUrl}
                                      alt={product.name}
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <DrinkIllustration name={product.name} />
                                  )}
                                </div>
                                {product.sku ? (
                                  <span className="brew-trace-code inline-block whitespace-nowrap">
                                    {product.sku}
                                  </span>
                                ) : null}
                              </div>
                            </td>
                            <td className="p-3 font-semibold">
                              {isEditing ? (
                                <div className="space-y-2">
                                  <input
                                    type="text"
                                    aria-label="แก้ไขชื่อเมนู"
                                    value={editName}
                                    onChange={(e) => setEditName(e.target.value)}
                                    className="brew-input"
                                  />
                                  <select
                                    aria-label="แก้ไขหมวดหมู่เมนู"
                                    value={editCategory}
                                    onChange={(e) => setEditCategory(e.target.value)}
                                    className="brew-input text-xs"
                                  >
                                    {CATEGORY_OPTIONS.map((cat) => (
                                      <option key={cat} value={cat}>
                                        หมวด{cat}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              ) : (
                                <div className="space-y-1">
                                  <div>{product.name}</div>
                                  {product.categoryName ? (
                                    <span className="brew-badge brew-badge--neutral">
                                      {product.categoryName}
                                    </span>
                                  ) : null}
                                </div>
                              )}
                            </td>
                            <td className="p-3">
                              {isEditing ? (
                                <div className="space-y-2">
                                  <input
                                    type="text"
                                    aria-label="แก้ไขคำอธิบายเมนู"
                                    value={editDesc}
                                    onChange={(e) => setEditDesc(e.target.value)}
                                    className="brew-input"
                                  />
                                  <div className="space-y-1.5 rounded-lg border border-[#DED6CC] bg-[#FAF7F0] p-2">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <label className="brew-btn brew-btn--secondary cursor-pointer px-2.5 py-1 text-xs">
                                        {uploadingEditImage ? <Spinner /> : null}
                                        <span>
                                          {uploadingEditImage ? 'กำลังอัปโหลด...' : 'เปลี่ยนรูป'}
                                        </span>
                                        <input
                                          type="file"
                                          accept="image/jpeg,image/png,image/webp,image/gif"
                                          disabled={uploadingEditImage || savingProd}
                                          onChange={(e) => handleUploadFile(e, 'edit')}
                                          className="sr-only"
                                        />
                                      </label>
                                      <input
                                        type="text"
                                        aria-label="แก้ไขลิงก์รูปภาพเมนู"
                                        placeholder="ลิงก์รูปภาพ"
                                        value={editImageUrl}
                                        onChange={(e) => setEditImageUrl(e.target.value)}
                                        className="brew-input min-w-[140px] flex-1 text-xs"
                                      />
                                      {editImageUrl ? (
                                        <button
                                          type="button"
                                          onClick={() => setEditImageUrl('')}
                                          className="brew-btn brew-btn--ghost px-2.5 text-xs"
                                        >
                                          ลบรูป
                                        </button>
                                      ) : null}
                                    </div>
                                    <div className="flex flex-wrap gap-1">
                                      {SAMPLE_CAFE_PHOTOS.map((sample) => (
                                        <button
                                          key={sample.url}
                                          type="button"
                                          onClick={() => setEditImageUrl(sample.url)}
                                          className={`brew-chip px-2 py-0.5 text-[11px] ${
                                            editImageUrl === sample.url
                                              ? 'brew-chip--active'
                                              : ''
                                          }`}
                                        >
                                          {sample.label}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <span className="brew-meta">
                                  {product.description || '-'}
                                </span>
                              )}
                            </td>
                            <td className="p-3">
                              {isEditing ? (
                                <div className="space-y-2">
                                  <input
                                    type="text"
                                    aria-label="แก้ไขส่วนผสมเมนู"
                                    placeholder="ส่วนผสม เช่น เอสเปรสโซ นมสด"
                                    value={editIngredients}
                                    onChange={(e) => setEditIngredients(e.target.value)}
                                    className="brew-input text-xs"
                                  />
                                  <input
                                    type="text"
                                    aria-label="แก้ไขสารก่อภูมิแพ้เมนู"
                                    placeholder="สารก่อภูมิแพ้ (เว้นว่างหากไม่มี)"
                                    value={editAllergens}
                                    onChange={(e) => setEditAllergens(e.target.value)}
                                    className="brew-input text-xs"
                                  />
                                </div>
                              ) : (
                                <div className="space-y-1 text-xs">
                                  <div>
                                    <span className="font-semibold text-[#30231D]">ส่วนผสม:</span>{' '}
                                    <span className="brew-meta text-xs">
                                      {product.ingredients || 'ยังไม่ระบุ'}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="font-semibold text-[#30231D]">ภูมิแพ้:</span>{' '}
                                    <span className="brew-meta text-xs">
                                      {product.allergens || 'ไม่มีระบุ'}
                                    </span>
                                  </div>
                                </div>
                              )}
                            </td>
                            <td className="p-3">
                              {isEditing ? (
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  aria-label="แก้ไขราคาเมนู"
                                  value={editPrice}
                                  onChange={(e) => setEditPrice(e.target.value)}
                                  className="brew-input max-w-[120px]"
                                />
                              ) : (
                                formatThb(product.price)
                              )}
                            </td>
                            <td className="p-3">
                              <StatusBadge available={product.available} />
                            </td>
                            <td className="p-3">
                              <div className="flex flex-wrap gap-2">
                                {isEditing ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={savingProd || uploadingEditImage}
                                      aria-busy={savingProd}
                                      onClick={() => handleSaveEditProduct(product.id)}
                                      className="brew-btn brew-btn--primary text-xs"
                                    >
                                      {savingProd ? <Spinner /> : null}
                                      <span>บันทึก</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={savingProd}
                                      onClick={() => setEditingId(null)}
                                      className="brew-btn brew-btn--secondary text-xs"
                                    >
                                      ยกเลิก
                                    </button>
                                  </>
                                ) : confirmDeleteId === product.id ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={deletingId === product.id}
                                      aria-busy={deletingId === product.id}
                                      onClick={() => handleDeleteProduct(product)}
                                      className="brew-btn brew-btn--danger text-xs"
                                    >
                                      {deletingId === product.id ? <Spinner /> : null}
                                      <span>ยืนยันลบ</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingId === product.id}
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="brew-btn brew-btn--secondary text-xs"
                                    >
                                      ยกเลิก
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      disabled={togglingId === product.id}
                                      onClick={() => startEditProduct(product)}
                                      className="brew-btn brew-btn--secondary text-xs"
                                    >
                                      แก้ไข
                                    </button>
                                    <button
                                      type="button"
                                      disabled={togglingId === product.id}
                                      aria-busy={togglingId === product.id}
                                      onClick={() => handleToggleAvailability(product)}
                                      className="brew-btn brew-btn--secondary text-xs"
                                    >
                                      {togglingId === product.id ? <Spinner /> : null}
                                      <span>
                                        {product.available ? 'ระงับขายชั่วคราว' : 'เปิดจำหน่าย'}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={togglingId === product.id}
                                      onClick={() => setConfirmDeleteId(product.id)}
                                      className="brew-btn brew-btn--ghost-danger px-3 text-xs"
                                    >
                                      ลบ
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {productsData ? (
                <Pagination
                  page={productsData.page}
                  size={productsData.size}
                  totalElements={productsData.totalElements}
                  onPageChange={(next) => setProdPage(Math.max(0, next))}
                  ariaLabel="เปลี่ยนหน้าจัดการเมนู"
                />
              ) : null}
            </div>
          ) : null}
        </div>
      )}

      {tab === 'inventory' && (
        <div className="space-y-6">
          {invStatus === 'success' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-[#CFC4B6] bg-white p-4 shadow-2xs">
                <p className="brew-meta m-0">วัตถุดิบทั้งหมด</p>
                <p className="m-0 mt-1 text-2xl font-bold text-[#39251F]">
                  {inventoryKpis.total} รายการ
                </p>
              </div>
              <div className="rounded-2xl border border-[#CFC4B6] bg-white p-4 shadow-2xs">
                <p className="brew-meta m-0">สต็อกต่ำกว่าเกณฑ์</p>
                <p className="m-0 mt-1 text-2xl font-bold text-[#92400E]">
                  {inventoryKpis.lowStockCount} รายการ
                </p>
              </div>
              <div className="rounded-2xl border border-[#CFC4B6] bg-white p-4 shadow-2xs">
                <p className="brew-meta m-0">มีการสำรองระหว่างออเดอร์</p>
                <p className="m-0 mt-1 text-2xl font-bold text-[#65734B]">
                  {inventoryKpis.reservedCount} รายการ
                </p>
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <form
              onSubmit={handleCreateIngredient}
              noValidate
              className="space-y-3 rounded-2xl border border-[#CFC4B6] bg-white p-5 shadow-2xs"
            >
              <h2 className="m-0 text-base font-bold">เพิ่มวัตถุดิบใหม่</h2>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  aria-label="ชื่อวัตถุดิบ"
                  placeholder="ชื่อวัตถุดิบ"
                  value={ingName}
                  onChange={(e) => setIngName(e.target.value)}
                  className="brew-input"
                />
                <input
                  type="text"
                  aria-label="หน่วย"
                  placeholder="หน่วย (g, ml)"
                  value={ingUnit}
                  onChange={(e) => setIngUnit(e.target.value)}
                  className="brew-input"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  aria-label="ต้นทุนต่อหน่วย"
                  placeholder="ต้นทุน"
                  value={ingCost}
                  onChange={(e) => setIngCost(e.target.value)}
                  className="brew-input"
                />
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  aria-label="จุดเตือนสต็อกต่ำ"
                  placeholder="จุดเตือนสต็อกต่ำ"
                  value={ingThreshold}
                  onChange={(e) => setIngThreshold(e.target.value)}
                  className="brew-input"
                />
              </div>
              <button
                type="submit"
                disabled={savingInv}
                aria-busy={savingInv && invAction === 'create'}
                className="brew-btn brew-btn--primary text-sm"
              >
                {savingInv && invAction === 'create' ? <Spinner /> : null}
                <span>เพิ่มวัตถุดิบ</span>
              </button>
            </form>

            <form
              onSubmit={handleAdjustStock}
              noValidate
              className="space-y-3 rounded-2xl border border-[#CFC4B6] bg-white p-5 shadow-2xs"
            >
              <h2 className="m-0 text-base font-bold">รับเข้า / ปรับสต็อกวัตถุดิบ</h2>
              <div className="grid grid-cols-2 gap-3">
                <select
                  aria-label="เลือกวัตถุดิบ"
                  value={adjIngId}
                  onChange={(e) => setAdjIngId(e.target.value)}
                  disabled={ingredients.length === 0}
                  className="brew-input"
                >
                  {ingredients.length === 0 ? (
                    <option value="">ยังไม่มีวัตถุดิบ</option>
                  ) : (
                    ingredients.map((ing) => (
                      <option key={ing.id} value={ing.id}>
                        {ing.name} ({ing.unit})
                      </option>
                    ))
                  )}
                </select>
                <select
                  aria-label="ประเภทรายการสต็อก"
                  value={adjKind}
                  onChange={(e) =>
                    setAdjKind(e.target.value as 'RECEIVE' | 'ADJUST')
                  }
                  className="brew-input"
                >
                  <option value="RECEIVE">รับวัตถุดิบเข้าคลัง</option>
                  <option value="ADJUST">ปรับปรุงยอดสต็อก</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  aria-label="จำนวน"
                  value={adjAmount}
                  onChange={(e) => setAdjAmount(e.target.value)}
                  className="brew-input"
                />
                <input
                  type="text"
                  aria-label="เหตุผล"
                  placeholder={adjKind === 'ADJUST' ? 'ระบุเหตุผล (จำเป็น)' : 'เหตุผล (ถ้ามี)'}
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  className="brew-input"
                />
              </div>
              <button
                type="submit"
                disabled={savingInv || ingredients.length === 0}
                aria-busy={savingInv && invAction === 'adjust'}
                className="brew-btn brew-btn--accent text-sm"
              >
                {savingInv && invAction === 'adjust' ? <Spinner /> : null}
                <span>บันทึกสต็อก</span>
              </button>
            </form>
          </div>

          {invFeedback ? (
            <div
              key={invPulse}
              role={invFeedback.kind === 'error' ? 'alert' : 'status'}
              className={`brew-alert ${
                invFeedback.kind === 'error'
                  ? 'brew-alert--error brew-shake'
                  : 'brew-alert--success'
              } text-sm`}
            >
              <span>{invFeedback.message}</span>
            </div>
          ) : null}

          {invStatus === 'error' && invLoadError && (
            <ErrorState message={invLoadError} onRetry={() => loadIngredients()} />
          )}

          {invStatus === 'loading' ? (
            <div role="status" className="brew-state-box">
              กำลังโหลดข้อมูลวัตถุดิบ...
            </div>
          ) : invStatus === 'success' && ingredients.length === 0 ? (
            <EmptyState
              title="ยังไม่มีข้อมูลวัตถุดิบในคลัง"
              description="เพิ่มวัตถุดิบใหม่ด้านบนเพื่อเริ่มติดตามยอดคงเหลือและสต็อกสำรอง"
            />
          ) : invStatus === 'success' ? (
            <div className="overflow-x-auto rounded-2xl border border-[#CFC4B6] bg-white shadow-2xs">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#CFC4B6] bg-[#EFE8DC]">
                    <th className="p-3">วัตถุดิบ</th>
                    <th className="p-3">คงเหลือในคลัง</th>
                    <th className="p-3">รอออเดอร์ใช้</th>
                    <th className="p-3">พร้อมใช้งาน</th>
                    <th className="p-3">เกณฑ์เตือน</th>
                    <th className="p-3">สถานะ</th>
                  </tr>
                </thead>
                <tbody>
                  {ingredients.map((ing) => {
                    const isLow = ing.available <= ing.lowStockThreshold;
                    return (
                      <tr key={ing.id} className="border-b border-[#DED6CC]/60">
                        <td className="p-3 font-semibold">{ing.name}</td>
                        <td className="p-3">
                          {ing.onHand} {ing.unit}
                        </td>
                        <td className="p-3">
                          {ing.reserved} {ing.unit}
                        </td>
                        <td className="p-3 font-semibold">
                          {ing.available} {ing.unit}
                        </td>
                        <td className="p-3 brew-meta">
                          {ing.lowStockThreshold} {ing.unit}
                        </td>
                        <td className="p-3">
                          <span
                            className={`brew-badge ${
                              isLow ? 'brew-badge--warning' : 'brew-badge--success'
                            }`}
                          >
                            {isLow ? 'สต็อกต่ำ' : 'ปกติ'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
