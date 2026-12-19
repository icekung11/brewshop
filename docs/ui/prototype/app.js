(function () {
  'use strict';

  const API_BASE = 'http://localhost:8080/api/v1';

  const MOCK_PRODUCTS = [
    {
      id: '11111111-1111-4111-8111-111111111101',
      name: 'Iced Latte',
      description: 'เอสเพรสโซ่คั่วกลางจากเมล็ดอาราบิก้าไทย ผสานนมสดเย็นเนื้อเนียน หอมละมุน ดื่มง่ายได้ทุกวัน',
      price: 85.0,
      available: true,
      _art: 'latte'
    },
    {
      id: '11111111-1111-4111-8111-111111111102',
      name: 'Iced Americano',
      description: 'เอสเพรสโซ่ดับเบิ้ลช็อตสกัดสดบนน้ำแข็งใส คงความหอมโทนถั่วและดาร์กช็อกโกแลต',
      price: 65.0,
      available: true,
      _art: 'americano'
    },
    {
      id: '11111111-1111-4111-8111-111111111103',
      name: 'Ceremonial Matcha Latte',
      description: 'มัทฉะเกรดพิธีจากอูจิ ชงสดด้วยแปรงไม้ไผ่ ผสานนมสดเย็นรสกลมกล่อม ไม่ขมฝาด',
      price: 95.0,
      available: true,
      _art: 'matcha'
    },
    {
      id: '11111111-1111-4111-8111-111111111104',
      name: 'Dirty Coffee',
      description: 'นมเย็นสูตรเฉพาะเนื้อครีมมี่ ราดด้วยช็อตเอสเพรสโซ่เข้มข้นแยกชั้นชัดเจน (แนะนำดื่มทันที)',
      price: 110.0,
      available: false,
      _art: 'dirty'
    },
    {
      id: '11111111-1111-4111-8111-111111111105',
      name: 'Iced Mocha',
      description: 'โกโก้แท้เข้มข้นผสานเอสเพรสโซ่และนมสด ให้รสสัมผัสหวานกำลังดีและกลิ่นคั่วชัด',
      price: 90.0,
      available: true,
      _art: 'mocha'
    },
    {
      id: '11111111-1111-4111-8111-111111111106',
      name: 'Yuzu Espresso Tonic',
      description: 'น้ำส้มยูซุเปรี้ยวหอมสดชื่น จับคู่กับโทนิกซ่าและเอสเพรสโซ่คั่วอ่อน-กลาง',
      price: 105.0,
      available: true,
      _art: 'yuzu'
    },
    {
      id: '11111111-1111-4111-8111-111111111107',
      name: 'Hot Flat White',
      description: 'ช็อตเอสเพรสโซ่เข้มข้นพร้อมไมโครโฟมเนียนละเอียด เสิร์ฟร้อนอุณหภูมิพอดีดื่ม',
      price: 80.0,
      available: true,
      _art: 'hot'
    },
    {
      id: '11111111-1111-4111-8111-111111111108',
      name: 'Almond Croissant',
      description: 'ครัวซองต์เนยสดฝรั่งเศสอบกรอบ สอดไส้ครีมอัลมอนด์และโรยอัลมอนด์สไลซ์อบใหม่',
      price: 95.0,
      available: false,
      _art: 'bakery'
    }
  ];

  const SIZE_OPTIONS = [
    { id: 'S', label: 'S (12 oz)', delta: 0 },
    { id: 'M', label: 'M (16 oz)', delta: 10 },
    { id: 'L', label: 'L (20 oz)', delta: 20 }
  ];
  const SWEET_OPTIONS = ['0%', '25%', '50%', '100%'];
  const MILK_OPTIONS = [
    { id: 'dairy', label: 'นมสดปกติ', delta: 0 },
    { id: 'oat', label: 'นมโอ๊ต', delta: 15 }
  ];
  const EXTRA_OPTIONS = [
    { id: 'shot', label: 'เพิ่มช็อตเอสเพรสโซ่', delta: 20 },
    { id: 'jelly', label: 'เจลลี่กาแฟ', delta: 15 }
  ];

  const ORDER_STEPS = [
    { key: 'PENDING_PAYMENT', label: 'รอชำระเงิน' },
    { key: 'CONFIRMED', label: 'ยืนยันออเดอร์' },
    { key: 'PREPARING', label: 'กำลังชง' },
    { key: 'READY_FOR_PICKUP', label: 'พร้อมรับที่ร้าน' },
    { key: 'COMPLETED', label: 'รับสินค้าแล้ว' }
  ];

  const appState = {
    sourceMode: 'mock',
    forcedState: 'normal',
    page: 0,
    size: 20,
    searchQuery: '',
    availabilityFilter: 'all',
    lastListResponse: null,
    user: { loggedIn: true, name: 'นภัสวรรณ ใจดี', email: 'napat@example.com', role: 'Customer' },
    authTab: 'login',
    authErrors: {},
    showPassword: false,
    detailDraft: { size: 'M', sweet: '50%', milk: 'dairy', extras: [], qty: 1 },
    cart: [
      {
        cartItemId: 'ci-1',
        productId: '11111111-1111-4111-8111-111111111101',
        name: 'Iced Latte',
        unitPrice: 95.0,
        qty: 1,
        optionsText: 'M (16 oz) · หวาน 50% · นมสดปกติ'
      }
    ],
    checkoutNote: '',
    checkoutSubmitting: false,
    orders: [
      {
        orderNumber: 'BS-000101',
        status: 'CONFIRMED',
        pickupType: 'ASAP',
        createdAt: '21:10 น.',
        note: 'แยกน้ำแข็งเล็กน้อย',
        total: 180.0,
        items: [
          { name: 'Iced Latte', optionsText: 'M (16 oz) · หวาน 50% · นมสดปกติ', qty: 1, lineTotal: 95.0 },
          { name: 'Iced Americano', optionsText: 'M (16 oz) · หวาน 0% · เพิ่มช็อต', qty: 1, lineTotal: 85.0 }
        ]
      },
      {
        orderNumber: 'BS-000100',
        status: 'PREPARING',
        pickupType: 'ASAP',
        createdAt: '21:04 น.',
        note: '',
        total: 110.0,
        items: [
          { name: 'Ceremonial Matcha Latte', optionsText: 'M (16 oz) · หวาน 25% · นมโอ๊ต', qty: 1, lineTotal: 110.0 }
        ]
      },
      {
        orderNumber: 'BS-000099',
        status: 'READY_FOR_PICKUP',
        pickupType: 'ASAP',
        createdAt: '20:56 น.',
        note: '',
        total: 65.0,
        items: [
          { name: 'Iced Americano', optionsText: 'S (12 oz) · หวาน 0%', qty: 1, lineTotal: 65.0 }
        ]
      }
    ],
    ingredients: [
      { id: 'ing-1', name: 'เมล็ดกาแฟคั่วกลาง (g)', onHand: 1800, reserved: 240, minThreshold: 500 },
      { id: 'ing-2', name: 'นมสดพาสเจอร์ไรส์ (ml)', onHand: 950, reserved: 300, minThreshold: 1000 },
      { id: 'ing-3', name: 'ผงมัทฉะอูจิ (g)', onHand: 120, reserved: 30, minThreshold: 150 },
      { id: 'ing-4', name: 'นมโอ๊ต (ml)', onHand: 2400, reserved: 180, minThreshold: 600 }
    ],
    staffMembers: [
      { id: 'st-1', name: 'กิตติภพ ชงดี', email: 'kitti@brewspace.local', role: 'Barista' },
      { id: 'st-2', name: 'ศิริพร จัดการ', email: 'siriporn@brewspace.local', role: 'Admin' }
    ],
    auditLogs: [
      { time: '21:08:12', actor: 'siriporn (Admin)', action: 'ADJUST_STOCK', target: 'นมสดพาสเจอร์ไรส์ +1,000 ml' },
      { time: '21:05:01', actor: 'kitti (Barista)', action: 'ORDER_STATUS', target: 'BS-000100 → PREPARING' },
      { time: '20:58:40', actor: 'owner@brewspace', action: 'ROLE_UPDATE', target: 'kitti → Barista' }
    ],
    ownerRange: '7d',
    sidebarOpen: false,
    adminAdjustError: ''
  };

  const els = {
    root: document.getElementById('app-root'),
    announcer: document.getElementById('sr-announcer'),
    modeMock: document.getElementById('mode-mock'),
    modeLive: document.getElementById('mode-live'),
    routeSelect: document.getElementById('route-select'),
    stateSelect: document.getElementById('state-select'),
    pageSizeSelect: document.getElementById('pagesize-select'),
    navCartCount: document.getElementById('nav-cart-count'),
    headerCartCount: document.getElementById('header-cart-count'),
    bottomCartCount: document.getElementById('bottom-cart-count'),
    modal: document.getElementById('confirm-modal'),
    modalTitle: document.getElementById('confirm-modal-title'),
    modalDesc: document.getElementById('confirm-modal-desc'),
    modalCancel: document.getElementById('confirm-modal-cancel'),
    modalOk: document.getElementById('confirm-modal-ok')
  };

  let modalConfirmCallback = null;
  let lastFocusedElement = null;

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatThb(price) {
    if (typeof price !== 'number' || Number.isNaN(price)) return '฿-';
    return '฿' + new Intl.NumberFormat('th-TH', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(price);
  }

  function announce(msg) {
    if (els.announcer) els.announcer.textContent = msg;
  }

  function syncCartCounters() {
    const count = appState.cart.reduce((sum, item) => sum + item.qty, 0);
    if (els.navCartCount) els.navCartCount.textContent = String(count);
    if (els.headerCartCount) els.headerCartCount.textContent = String(count);
    if (els.bottomCartCount) els.bottomCartCount.textContent = String(count);
  }

  function openConfirmModal(title, desc, onConfirm) {
    lastFocusedElement = document.activeElement;
    modalConfirmCallback = onConfirm;
    els.modalTitle.textContent = title;
    els.modalDesc.textContent = desc;
    els.modal.hidden = false;
    els.modalCancel.focus();
  }

  function closeConfirmModal() {
    els.modal.hidden = true;
    modalConfirmCallback = null;
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus();
    }
  }

  function handleModalKeydown(e) {
    if (els.modal.hidden) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      closeConfirmModal();
      return;
    }
    if (e.key === 'Tab') {
      const focusables = [els.modalCancel, els.modalOk];
      const currentIdx = focusables.indexOf(document.activeElement);
      if (e.shiftKey) {
        if (currentIdx <= 0) {
          e.preventDefault();
          focusables[focusables.length - 1].focus();
        }
      } else if (currentIdx === focusables.length - 1) {
        e.preventDefault();
        focusables[0].focus();
      }
    }
  }

  function getArtPalette(name, artHint) {
    const key = (artHint || name || '').toLowerCase();
    if (key.includes('matcha')) return { bg: '#E6ECD8', cup: '#65734B', liquid: '#4F5D37', accent: '#FFFFFF' };
    if (key.includes('yuzu')) return { bg: '#FBF0D9', cup: '#92400E', liquid: '#D97706', accent: '#FEF3C7' };
    if (key.includes('croissant') || key.includes('bakery')) return { bg: '#F4E8D8', cup: '#78350F', liquid: '#B45309', accent: '#FDE68A' };
    if (key.includes('americano')) return { bg: '#ECE4DA', cup: '#241C18', liquid: '#3E2723', accent: '#D6CCC2' };
    return { bg: '#EFE8DC', cup: '#3E2723', liquid: '#8D6E63', accent: '#FFFFFF' };
  }

  function renderDrinkIllustration(product, large) {
    const p = getArtPalette(product.name, product._art);
    const label = (large ? 'ภาพประกอบสินค้า ' : 'ภาพประกอบเมนู ') + (product.name || '');
    return `
      <svg viewBox="0 0 400 300" role="img" aria-label="${escapeHtml(label)}" xmlns="http://www.w3.org/2000/svg">
        <rect width="400" height="300" fill="${p.bg}" />
        <circle cx="200" cy="150" r="96" fill="${p.accent}" opacity="0.55" />
        <path d="M142 96H258L244 226C243 234 236 240 228 240H172C164 240 157 234 156 226L142 96Z" fill="${p.cup}" />
        <path d="M150 132H250L241 218C240 225 234 230 227 230H173C166 230 160 225 159 218L150 132Z" fill="${p.liquid}" />
        <rect x="132" y="84" width="136" height="14" rx="7" fill="#FFFFFF" stroke="${p.cup}" stroke-width="3" />
        <rect x="195" y="42" width="10" height="44" rx="5" fill="${p.cup}" />
      </svg>
    `;
  }

  function renderHeroVisual() {
    return `
      <svg viewBox="0 0 480 360" role="img" aria-label="ภาพประกอบแก้วกาแฟพิเศษ BrewSpace" xmlns="http://www.w3.org/2000/svg">
        <rect width="480" height="360" fill="#EFE8DC" />
        <circle cx="240" cy="180" r="128" fill="#F8F4ED" />
        <ellipse cx="240" cy="270" rx="112" ry="18" fill="#DED6CC" />
        <path d="M158 134H310V208C310 242 282 268 248 268H220C186 268 158 242 158 208V134Z" fill="#3E2723" />
        <path d="M310 154H332C349 154 362 167 362 184C362 201 349 214 332 214H310" fill="none" stroke="#3E2723" stroke-width="14" stroke-linecap="round" />
        <ellipse cx="234" cy="134" rx="76" ry="14" fill="#FFFFFF" />
        <ellipse cx="234" cy="134" rx="64" ry="10" fill="#8D6E63" />
        <path d="M196 92C196 74 214 74 214 56M236 86C236 68 254 68 254 50M274 94C274 78 290 78 290 62" stroke="#65734B" stroke-width="5" stroke-linecap="round" fill="none" />
      </svg>
    `;
  }

  function renderAvailabilityBadge(available) {
    if (available) {
      return `<span class="brew-badge brew-badge--success"><span aria-hidden="true">✓</span><span>พร้อมสั่ง</span></span>`;
    }
    return `<span class="brew-badge brew-badge--error"><span aria-hidden="true">✕</span><span>สินค้าหมดชั่วคราว</span></span>`;
  }

  function renderOrderStatusBadge(status) {
    const map = {
      PENDING_PAYMENT: { cls: 'brew-badge--warning', icon: '◔', text: 'รอชำระเงิน' },
      CONFIRMED: { cls: 'brew-badge--success', icon: '✓', text: 'ยืนยันออเดอร์' },
      PREPARING: { cls: 'brew-badge--warning', icon: '☕', text: 'กำลังชง' },
      READY_FOR_PICKUP: { cls: 'brew-badge--success', icon: '★', text: 'พร้อมรับที่ร้าน' },
      COMPLETED: { cls: 'brew-badge--success', icon: '✓', text: 'เสร็จสิ้น' },
      CANCELLED: { cls: 'brew-badge--error', icon: '✕', text: 'ยกเลิกแล้ว' }
    };
    const item = map[status] || { cls: 'brew-badge--neutral', icon: '•', text: status };
    return `<span class="brew-badge ${item.cls}"><span aria-hidden="true">${item.icon}</span><span>${escapeHtml(item.text)}</span></span>`;
  }

  function renderErrorBanner(errorObj, retryAction) {
    const code = escapeHtml(errorObj.code || 'INTERNAL_ERROR');
    const message = escapeHtml(errorObj.message || 'ไม่สามารถโหลดข้อมูลได้ในขณะนี้');
    const traceId = escapeHtml(errorObj.traceId || 'local-trace');
    return `
      <section class="brew-alert brew-alert--error" role="alert" style="margin-top: 24px;">
        <div>
          <h2 style="margin: 0 0 6px; font-size: 1.125rem;">เกิดข้อผิดพลาดในการเชื่อมต่อ</h2>
          <p style="margin: 0 0 8px;">${message} กรุณาตรวจสอบแล้วลองใหม่อีกครั้ง</p>
          <div style="display: flex; flex-wrap: wrap; gap: 8px;">
            <span class="brew-trace-code">code: ${code}</span>
            <span class="brew-trace-code">traceId: ${traceId}</span>
          </div>
        </div>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button type="button" class="brew-btn brew-btn--danger" data-action="${escapeHtml(retryAction)}">ลองโหลดใหม่</button>
          <a href="#/menu" class="brew-btn brew-btn--secondary">กลับหน้าเมนู</a>
        </div>
      </section>
    `;
  }

  function renderLoadingCatalog() {
    const cards = Array.from({ length: 6 }, () => `
      <div class="brew-product-card" aria-hidden="true">
        <div class="brew-product-media brew-skeleton"></div>
        <div class="brew-product-body">
          <div class="brew-skeleton" style="height: 22px; width: 45%; border-radius: 999px;"></div>
          <div class="brew-skeleton" style="height: 22px; width: 80%;"></div>
          <div class="brew-skeleton" style="height: 16px; width: 100%;"></div>
          <div class="brew-skeleton" style="height: 44px; width: 100%; margin-top: 8px;"></div>
        </div>
      </div>
    `).join('');
    return `<section aria-busy="true" style="margin-top: 24px;"><p class="brew-meta" role="status">กำลังโหลดรายการเมนู...</p><div class="brew-catalog-grid">${cards}</div></section>`;
  }

  function renderLoadingDetail() {
    return `
      <section aria-busy="true" style="margin-top: 24px;">
        <p class="brew-meta" role="status">กำลังโหลดรายละเอียดสินค้า...</p>
        <div class="brew-detail-layout">
          <div class="brew-detail-media brew-skeleton"></div>
          <div class="brew-detail-panel">
            <div class="brew-skeleton" style="height: 24px; width: 120px; border-radius: 999px;"></div>
            <div class="brew-skeleton" style="height: 36px; width: 70%;"></div>
            <div class="brew-skeleton" style="height: 32px; width: 140px;"></div>
            <div class="brew-skeleton" style="height: 44px; width: 220px;"></div>
          </div>
        </div>
      </section>
    `;
  }

  function renderNotFoundDetail(productId, errorPayload) {
    const code = escapeHtml((errorPayload && errorPayload.code) || 'PRODUCT_NOT_FOUND');
    const message = escapeHtml((errorPayload && errorPayload.message) || 'ไม่พบสินค้าที่คุณต้องการ');
    const traceId = escapeHtml((errorPayload && errorPayload.traceId) || 'trace-404-demo');
    return `
      <nav class="brew-breadcrumb" aria-label="ตำแหน่งปัจจุบัน">
        <a href="#/menu" class="brew-back-link">← กลับไปหน้าเมนู</a>
        <span>/</span><span>ไม่พบสินค้า</span>
      </nav>
      <section class="brew-state-box" role="alert">
        <span class="brew-badge brew-badge--error">HTTP 404 · ไม่พบสินค้า</span>
        <h1 style="margin: 0; font-size: 1.75rem;">${message}</h1>
        <p class="brew-meta" style="margin: 0; max-width: 50ch;">
          รหัสสินค้า <span class="brew-trace-code">${escapeHtml(productId)}</span> อาจไม่มีอยู่ในระบบ กรุณาเลือกเมนูใหม่
        </p>
        <div style="display: flex; flex-wrap: wrap; gap: 8px; justify-content: center;">
          <span class="brew-trace-code">code: ${code}</span>
          <span class="brew-trace-code">traceId: ${traceId}</span>
        </div>
        <a href="#/menu" class="brew-btn brew-btn--primary">กลับไปหน้าเมนูทั้งหมด</a>
      </section>
    `;
  }

  async function fetchProducts(page, size) {
    if (appState.forcedState === 'loading') return { status: 'loading' };
    if (appState.forcedState === 'empty') return { status: 'ok', data: { content: [], page: 0, size, totalElements: 0 } };
    if (appState.forcedState === 'error') {
      return {
        status: 'error',
        error: { code: 'SERVICE_UNAVAILABLE', message: 'ระบบหลังบ้านไม่พร้อมใช้งาน (500)', fieldErrors: [], traceId: 'demo-err-500' }
      };
    }
    if (appState.sourceMode === 'live') {
      try {
        const res = await fetch(`${API_BASE}/products?page=${encodeURIComponent(page)}&size=${encodeURIComponent(size)}`);
        const body = await res.json().catch(() => null);
        if (!res.ok) return { status: 'error', error: body || { code: `HTTP_${res.status}`, message: 'โหลดเมนูไม่สำเร็จ', fieldErrors: [], traceId: 'live-err' } };
        return { status: 'ok', data: body };
      } catch {
        return { status: 'error', error: { code: 'NETWORK_ERROR', message: 'เชื่อมต่อ http://localhost:8080 ไม่ได้', fieldErrors: [], traceId: 'live-net' } };
      }
    }
    return {
      status: 'ok',
      data: {
        content: MOCK_PRODUCTS.slice(page * size, (page + 1) * size),
        page,
        size,
        totalElements: MOCK_PRODUCTS.length
      }
    };
  }

  async function fetchProductDetail(id) {
    if (appState.forcedState === 'loading') return { status: 'loading' };
    if (appState.forcedState === 'error') {
      return { status: 'error', error: { code: 'INTERNAL_ERROR', message: 'ไม่สามารถโหลดรายละเอียดสินค้าได้', fieldErrors: [], traceId: 'demo-detail-500' } };
    }
    if (appState.forcedState === 'not_found') {
      return { status: 'not_found', error: { code: 'PRODUCT_NOT_FOUND', message: 'ไม่พบสินค้าที่ระบุในระบบ', fieldErrors: [], traceId: 'demo-404' } };
    }
    if (appState.sourceMode === 'live') {
      try {
        const res = await fetch(`${API_BASE}/products/${encodeURIComponent(id)}`);
        const body = await res.json().catch(() => null);
        if (res.status === 404) return { status: 'not_found', error: body || { code: 'PRODUCT_NOT_FOUND', message: 'ไม่พบสินค้า', fieldErrors: [], traceId: 'live-404' } };
        if (!res.ok) return { status: 'error', error: body || { code: `HTTP_${res.status}`, message: 'เกิดข้อผิดพลาด', fieldErrors: [], traceId: 'live-err' } };
        return { status: 'ok', data: body };
      } catch {
        return { status: 'error', error: { code: 'NETWORK_ERROR', message: 'เชื่อมต่อ localhost:8080 ไม่ได้', fieldErrors: [], traceId: 'live-net' } };
      }
    }
    const found = MOCK_PRODUCTS.find((p) => p.id === id);
    if (!found) return { status: 'not_found', error: { code: 'PRODUCT_NOT_FOUND', message: 'ไม่พบสินค้าที่ระบุในเมนู', fieldErrors: [], traceId: 'mock-404' } };
    return { status: 'ok', data: found };
  }

  function filterVisibleItems(items) {
    const q = appState.searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (appState.availabilityFilter === 'available' && !item.available) return false;
      if (appState.availabilityFilter === 'unavailable' && item.available) return false;
      if (!q) return true;
      return `${item.name || ''} ${item.description || ''}`.toLowerCase().includes(q);
    });
  }

  function renderCatalogPage(result) {
    const heroHtml = `
      <section class="brew-hero" aria-labelledby="hero-heading">
        <div>
          <span class="brew-hero-eyebrow">Specialty Coffee · สั่งล่วงหน้ารับที่ร้าน</span>
          <h1 id="hero-heading" class="brew-display-title">Freshly brewed, made for your day.</h1>
          <p class="brew-hero-subtitle">เลือกเมนู ปรับแต่งความหวาน-ขนาดแก้ว ชำระเงินและติดตามสถานะออเดอร์ได้ครบวงจร</p>
          <div class="brew-hero-actions">
            <a href="#menu-section" class="brew-btn brew-btn--primary">ดูเมนูเครื่องดื่ม</a>
            <a href="#/cart" class="brew-btn brew-btn--secondary">ไปที่ตะกร้า (${appState.cart.reduce((s, i) => s + i.qty, 0)})</a>
          </div>
        </div>
        <div class="brew-hero-visual">${renderHeroVisual()}</div>
      </section>
    `;

    let bodyHtml = '';
    if (result.status === 'loading') {
      bodyHtml = renderLoadingCatalog();
    } else if (result.status === 'error') {
      bodyHtml = renderErrorBanner(result.error, 'reload-list');
    } else {
      const payload = result.data || { content: [], page: 0, size: appState.size, totalElements: 0 };
      const filtered = filterVisibleItems(Array.isArray(payload.content) ? payload.content : []);
      const hasFilter = Boolean(appState.searchQuery.trim()) || appState.availabilityFilter !== 'all';

      const toolbar = `
        <div class="brew-toolbar" id="menu-section">
          <div>
            <h2 class="brew-section-title">เมนูเครื่องดื่มและเบเกอรี่</h2>
            <p class="brew-meta" style="margin: 4px 0 0;">หน้า ${payload.page + 1} · ทั้งหมด ${payload.totalElements} รายการ</p>
          </div>
          <div style="display: flex; flex-direction: column; gap: 12px; width: 100%; max-width: 540px;">
            <div class="brew-search-wrap" style="max-width: 100%;">
              <label for="menu-search" class="brew-sr-only">ค้นหาเมนู</label>
              <svg class="brew-search-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <circle cx="9" cy="9" r="6" /><path d="M13.5 13.5L17 17" stroke-linecap="round" />
              </svg>
              <input id="menu-search" type="search" class="brew-input brew-input--search" placeholder="ค้นหาชื่อเมนู..." value="${escapeHtml(appState.searchQuery)}" />
            </div>
            <div class="brew-chips" role="group" aria-label="กรองสถานะ">
              <button type="button" class="brew-chip ${appState.availabilityFilter === 'all' ? 'brew-chip--active' : ''}" data-filter="all" aria-pressed="${appState.availabilityFilter === 'all'}">ทั้งหมด</button>
              <button type="button" class="brew-chip ${appState.availabilityFilter === 'available' ? 'brew-chip--active' : ''}" data-filter="available" aria-pressed="${appState.availabilityFilter === 'available'}">พร้อมสั่ง</button>
              <button type="button" class="brew-chip ${appState.availabilityFilter === 'unavailable' ? 'brew-chip--active' : ''}" data-filter="unavailable" aria-pressed="${appState.availabilityFilter === 'unavailable'}">สินค้าหมด</button>
            </div>
          </div>
        </div>
      `;

      if (filtered.length === 0) {
        bodyHtml = toolbar + `
          <section class="brew-state-box" role="status">
            <h2 style="margin: 0; font-size: 1.25rem;">ไม่พบเมนูที่ตรงกับเงื่อนไข</h2>
            <p class="brew-meta" style="margin: 0;">ลองล้างตัวกรองหรือรีเฟรชเพื่อโหลดเมนูทั้งหมดอีกครั้ง</p>
            <button type="button" class="brew-btn brew-btn--primary" data-action="${hasFilter ? 'clear-filters' : 'reload-list'}">
              ${hasFilter ? 'ล้างคำค้นหาและตัวกรอง' : 'รีเฟรชเมนู'}
            </button>
          </section>
        `;
      } else {
        const cards = filtered.map((p) => `
          <article class="brew-product-card ${p.available ? '' : 'brew-product-card--unavailable'}">
            <a href="#/menu/${encodeURIComponent(p.id)}" class="brew-product-media" aria-label="ดูรายละเอียด ${escapeHtml(p.name)}">
              ${renderDrinkIllustration(p, false)}
            </a>
            <div class="brew-product-body">
              ${renderAvailabilityBadge(Boolean(p.available))}
              <h3 class="brew-product-title">${escapeHtml(p.name)}</h3>
              <p class="brew-product-desc">${escapeHtml(p.description || 'ไม่มีรายละเอียดเพิ่มเติม')}</p>
              <div class="brew-product-footer">
                <span class="brew-price" style="font-size: 1.125rem;">${escapeHtml(formatThb(p.price))}</span>
                <a href="#/menu/${encodeURIComponent(p.id)}" class="brew-btn ${p.available ? 'brew-btn--primary' : 'brew-btn--secondary'}">ดูรายละเอียด</a>
              </div>
            </div>
          </article>
        `).join('');

        const totalPages = Math.max(1, Math.ceil((payload.totalElements || 0) / (payload.size || appState.size)));
        const cur = payload.page || 0;
        bodyHtml = toolbar + `<div class="brew-catalog-grid">${cards}</div>
          <nav class="brew-pagination" aria-label="เปลี่ยนหน้าเมนู">
            <span class="brew-meta">หน้า ${cur + 1} / ${totalPages} (ทั้งหมด ${payload.totalElements} รายการ)</span>
            <div class="brew-pagination-controls">
              <button type="button" class="brew-btn brew-btn--secondary" data-action="prev-page" ${cur <= 0 ? 'disabled' : ''}>ก่อนหน้า</button>
              <button type="button" class="brew-btn brew-btn--secondary" data-action="next-page" ${cur + 1 >= totalPages ? 'disabled' : ''}>ถัดไป</button>
            </div>
          </nav>`;
      }
    }

    els.root.innerHTML = heroHtml + bodyHtml;
    attachCatalogListeners();
  }

  function computeDraftUnitPrice(basePrice) {
    const d = appState.detailDraft;
    const sizeObj = SIZE_OPTIONS.find((s) => s.id === d.size) || SIZE_OPTIONS[0];
    const milkObj = MILK_OPTIONS.find((m) => m.id === d.milk) || MILK_OPTIONS[0];
    const extrasDelta = d.extras.reduce((sum, id) => {
      const found = EXTRA_OPTIONS.find((x) => x.id === id);
      return sum + (found ? found.delta : 0);
    }, 0);
    return Number(basePrice || 0) + sizeObj.delta + milkObj.delta + extrasDelta;
  }

  function renderDetailPage(productId, result) {
    if (result.status === 'loading') { els.root.innerHTML = renderLoadingDetail(); return; }
    if (result.status === 'not_found') { els.root.innerHTML = renderNotFoundDetail(productId, result.error); return; }
    if (result.status === 'error') {
      els.root.innerHTML = `<nav class="brew-breadcrumb"><a href="#/menu" class="brew-back-link">← กลับหน้าเมนู</a></nav>${renderErrorBanner(result.error, 'reload-detail')}`;
      document.querySelector('[data-action="reload-detail"]')?.addEventListener('click', () => { appState.forcedState = 'normal'; els.stateSelect.value = 'normal'; renderCurrentRoute(); });
      return;
    }

    const product = result.data;
    const d = appState.detailDraft;
    const unitPrice = computeDraftUnitPrice(product.price);
    const lineTotal = unitPrice * d.qty;

    els.root.innerHTML = `
      <nav class="brew-breadcrumb" aria-label="ตำแหน่งปัจจุบัน">
        <a href="#/menu" class="brew-back-link">← กลับไปหน้าเมนู</a>
        <span>/</span><span>${escapeHtml(product.name)}</span>
      </nav>
      <article class="brew-detail-layout" aria-labelledby="detail-product-name">
        <div class="brew-detail-media">${renderDrinkIllustration(product, true)}</div>
        <div class="brew-detail-panel">
          <div>${renderAvailabilityBadge(Boolean(product.available))}</div>
          <h1 id="detail-product-name" class="brew-detail-title">${escapeHtml(product.name)}</h1>
          <div class="brew-detail-price">${escapeHtml(formatThb(unitPrice))} <span class="brew-meta">(ต่อแก้ว)</span></div>
          <p style="margin: 0;">${escapeHtml(product.description || 'ไม่มีรายละเอียดเพิ่มเติม')}</p>
          <hr class="brew-detail-divider" />

          <fieldset class="brew-option-group">
            <legend class="brew-option-legend"><span>ขนาดแก้ว</span><span class="brew-badge brew-badge--neutral">บังคับเลือก</span></legend>
            <div class="brew-option-list">
              ${SIZE_OPTIONS.map((s) => `<button type="button" class="brew-option-pill ${d.size === s.id ? 'brew-option-pill--selected' : ''}" data-opt-size="${s.id}" aria-pressed="${d.size === s.id}">${escapeHtml(s.label)} ${s.delta ? `(+฿${s.delta})` : ''}</button>`).join('')}
            </div>
          </fieldset>

          <fieldset class="brew-option-group">
            <legend class="brew-option-legend"><span>ระดับความหวาน</span><span class="brew-badge brew-badge--neutral">บังคับเลือก</span></legend>
            <div class="brew-option-list">
              ${SWEET_OPTIONS.map((sw) => `<button type="button" class="brew-option-pill ${d.sweet === sw ? 'brew-option-pill--selected' : ''}" data-opt-sweet="${sw}" aria-pressed="${d.sweet === sw}">หวาน ${sw}</button>`).join('')}
            </div>
          </fieldset>

          <fieldset class="brew-option-group">
            <legend class="brew-option-legend"><span>ชนิดนม</span></legend>
            <div class="brew-option-list">
              ${MILK_OPTIONS.map((m) => `<button type="button" class="brew-option-pill ${d.milk === m.id ? 'brew-option-pill--selected' : ''}" data-opt-milk="${m.id}" aria-pressed="${d.milk === m.id}">${escapeHtml(m.label)} ${m.delta ? `(+฿${m.delta})` : ''}</button>`).join('')}
            </div>
          </fieldset>

          <fieldset class="brew-option-group">
            <legend class="brew-option-legend"><span>ท็อปปิงเพิ่มเติม</span></legend>
            <div class="brew-option-list">
              ${EXTRA_OPTIONS.map((x) => {
                const active = d.extras.includes(x.id);
                return `<button type="button" class="brew-option-pill ${active ? 'brew-option-pill--selected' : ''}" data-opt-extra="${x.id}" aria-pressed="${active}">${escapeHtml(x.label)} (+฿${x.delta})</button>`;
              }).join('')}
            </div>
          </fieldset>

          <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 16px; margin-top: 8px;">
            <div class="brew-stepper" role="group" aria-label="จำนวนแก้ว">
              <button type="button" class="brew-stepper-btn" id="detail-qty-minus" aria-label="ลดจำนวน" ${d.qty <= 1 ? 'disabled' : ''}>−</button>
              <span class="brew-stepper-val">${d.qty}</span>
              <button type="button" class="brew-stepper-btn" id="detail-qty-plus" aria-label="เพิ่มจำนวน">+</button>
            </div>
            ${product.available
              ? `<button type="button" class="brew-btn brew-btn--primary" id="detail-add-cart" style="flex: 1 1 220px;">เพิ่มลงตะกร้า · ${escapeHtml(formatThb(lineTotal))}</button>`
              : `<button type="button" class="brew-btn brew-btn--secondary" disabled>สินค้าหมดชั่วคราว</button>`}
          </div>
          <p class="brew-meta" style="margin: 0;">รหัสสินค้า: <span class="brew-trace-code">${escapeHtml(product.id)}</span></p>
        </div>
      </article>
    `;

    document.querySelectorAll('[data-opt-size]').forEach((b) => b.addEventListener('click', () => { appState.detailDraft.size = b.getAttribute('data-opt-size'); renderDetailPage(productId, result); }));
    document.querySelectorAll('[data-opt-sweet]').forEach((b) => b.addEventListener('click', () => { appState.detailDraft.sweet = b.getAttribute('data-opt-sweet'); renderDetailPage(productId, result); }));
    document.querySelectorAll('[data-opt-milk]').forEach((b) => b.addEventListener('click', () => { appState.detailDraft.milk = b.getAttribute('data-opt-milk'); renderDetailPage(productId, result); }));
    document.querySelectorAll('[data-opt-extra]').forEach((b) => b.addEventListener('click', () => {
      const id = b.getAttribute('data-opt-extra');
      const idx = appState.detailDraft.extras.indexOf(id);
      if (idx >= 0) appState.detailDraft.extras.splice(idx, 1); else appState.detailDraft.extras.push(id);
      renderDetailPage(productId, result);
    }));
    document.getElementById('detail-qty-minus')?.addEventListener('click', () => { if (appState.detailDraft.qty > 1) { appState.detailDraft.qty -= 1; renderDetailPage(productId, result); } });
    document.getElementById('detail-qty-plus')?.addEventListener('click', () => { appState.detailDraft.qty += 1; renderDetailPage(productId, result); });
    document.getElementById('detail-add-cart')?.addEventListener('click', () => {
      const sizeLbl = SIZE_OPTIONS.find((s) => s.id === d.size)?.label || d.size;
      const milkLbl = MILK_OPTIONS.find((m) => m.id === d.milk)?.label || d.milk;
      const extrasLbl = d.extras.map((id) => EXTRA_OPTIONS.find((x) => x.id === id)?.label).filter(Boolean).join(', ');
      appState.cart.push({
        cartItemId: 'ci-' + Date.now(),
        productId: product.id,
        name: product.name,
        unitPrice,
        qty: d.qty,
        optionsText: [sizeLbl, 'หวาน ' + d.sweet, milkLbl, extrasLbl].filter(Boolean).join(' · ')
      });
      syncCartCounters();
      announce(`เพิ่ม ${product.name} ลงตะกร้าแล้ว`);
      window.location.hash = '#/cart';
    });
  }

  function renderCartPage() {
    if (appState.forcedState === 'loading') { els.root.innerHTML = renderLoadingCatalog(); return; }
    if (appState.forcedState === 'empty' || appState.cart.length === 0) {
      els.root.innerHTML = `
        <h1 class="brew-section-title" style="margin-top: 24px;">ตะกร้าสินค้า</h1>
        <section class="brew-state-box" style="margin-top: 16px;" role="status">
          <h2 style="margin: 0;">ตะกร้าของคุณยังว่างอยู่</h2>
          <p class="brew-meta" style="margin: 0;">เลือกเครื่องดื่มที่ชอบจากหน้าเมนูเพื่อเริ่มต้นสั่งซื้อ</p>
          <a href="#/menu" class="brew-btn brew-btn--primary">เลือกดูเมนู</a>
        </section>`;
      return;
    }

    const subtotal = appState.cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
    const itemsHtml = appState.cart.map((item) => `
      <article class="brew-cart-item">
        <div>
          <h2 style="margin: 0 0 4px; font-size: 1.0625rem;">${escapeHtml(item.name)}</h2>
          <p class="brew-meta" style="margin: 0 0 8px;">${escapeHtml(item.optionsText)}</p>
          <span class="brew-price">${escapeHtml(formatThb(item.unitPrice))} / แก้ว</span>
        </div>
        <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
          <div class="brew-stepper" role="group" aria-label="จำนวน ${escapeHtml(item.name)}">
            <button type="button" class="brew-stepper-btn" data-cart-minus="${escapeHtml(item.cartItemId)}" aria-label="ลดจำนวน ${escapeHtml(item.name)}" ${item.qty <= 1 ? 'disabled' : ''}>−</button>
            <span class="brew-stepper-val">${item.qty}</span>
            <button type="button" class="brew-stepper-btn" data-cart-plus="${escapeHtml(item.cartItemId)}" aria-label="เพิ่มจำนวน ${escapeHtml(item.name)}">+</button>
          </div>
          <button type="button" class="brew-btn brew-btn--ghost-danger" data-cart-remove="${escapeHtml(item.cartItemId)}">ลบ</button>
        </div>
      </article>
    `).join('');

    els.root.innerHTML = `
      <nav class="brew-breadcrumb"><a href="#/menu" class="brew-back-link">← เลือกเมนูเพิ่ม</a><span>/</span><span>ตะกร้าสินค้า</span></nav>
      <h1 class="brew-section-title" style="margin-bottom: 16px;">ตะกร้าสินค้า (${appState.cart.reduce((s, i) => s + i.qty, 0)} แก้ว)</h1>
      <div class="brew-split-layout">
        <div style="display: flex; flex-direction: column; gap: 12px;">${itemsHtml}</div>
        <aside class="brew-summary-card" aria-label="สรุปยอดตะกร้า">
          <h2 style="margin: 0 0 12px; font-size: 1.125rem;">สรุปคำสั่งซื้อ</h2>
          <div class="brew-summary-row"><span>ยอดรวมสินค้า</span><span class="brew-price">${escapeHtml(formatThb(subtotal))}</span></div>
          <div class="brew-summary-row"><span>รับที่ร้าน (ASAP)</span><span>ฟรี</span></div>
          <div class="brew-summary-row brew-summary-total"><span>ยอดชำระสุทธิ</span><span>${escapeHtml(formatThb(subtotal))}</span></div>
          <p class="brew-meta" style="margin: 8px 0 16px;">ระบบจะตรวจสอบราคาและสต็อกวัตถุดิบฝั่งเซิร์ฟเวอร์อีกครั้งก่อนสร้างออเดอร์ (BRULE-004)</p>
          <a href="#/checkout" class="brew-btn brew-btn--primary brew-btn--full">ไปหน้าชำระเงิน</a>
        </aside>
      </div>
      <div class="brew-sticky-bar">
        <div><div class="brew-meta">ยอดสุทธิ</div><div class="brew-price">${escapeHtml(formatThb(subtotal))}</div></div>
        <a href="#/checkout" class="brew-btn brew-btn--primary">ชำระเงิน</a>
      </div>
    `;

    document.querySelectorAll('[data-cart-minus]').forEach((b) => b.addEventListener('click', () => {
      const it = appState.cart.find((x) => x.cartItemId === b.getAttribute('data-cart-minus'));
      if (it && it.qty > 1) { it.qty -= 1; syncCartCounters(); renderCartPage(); announce('ปรับจำนวนสินค้าแล้ว'); }
    }));
    document.querySelectorAll('[data-cart-plus]').forEach((b) => b.addEventListener('click', () => {
      const it = appState.cart.find((x) => x.cartItemId === b.getAttribute('data-cart-plus'));
      if (it) { it.qty += 1; syncCartCounters(); renderCartPage(); announce('ปรับจำนวนสินค้าแล้ว'); }
    }));
    document.querySelectorAll('[data-cart-remove]').forEach((b) => b.addEventListener('click', () => {
      appState.cart = appState.cart.filter((x) => x.cartItemId !== b.getAttribute('data-cart-remove'));
      syncCartCounters();
      renderCartPage();
      announce('ลบรายการออกจากตะกร้าแล้ว');
    }));
  }

  function renderCheckoutPage() {
    const subtotal = appState.cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
    const conflictAlert = appState.forcedState === 'conflict' ? `
      <section class="brew-alert brew-alert--error" role="alert" style="margin-bottom: 16px;">
        <div>
          <strong>HTTP 409 · วัตถุดิบหรือราคาเปลี่ยนแปลง</strong>
          <p style="margin: 4px 0 0;">วัตถุดิบไม่พอสำหรับบางรายการ กรุณากลับไปแก้ไขตะกร้าแล้วลองใหม่อีกครั้ง</p>
        </div>
        <a href="#/cart" class="brew-btn brew-btn--secondary">กลับไปแก้ไขตะกร้า</a>
      </section>` : '';

    if (appState.cart.length === 0) {
      els.root.innerHTML = `<section class="brew-state-box" style="margin-top: 24px;"><h1>ไม่มีสินค้าสำหรับชำระเงิน</h1><a href="#/menu" class="brew-btn brew-btn--primary">กลับไปหน้าเมนู</a></section>`;
      return;
    }

    els.root.innerHTML = `
      <nav class="brew-breadcrumb"><a href="#/cart" class="brew-back-link">← กลับไปตะกร้า</a><span>/</span><span>Checkout</span></nav>
      <h1 class="brew-section-title" style="margin-bottom: 16px;">ยืนยันคำสั่งซื้อและชำระเงิน (Mock)</h1>
      ${conflictAlert}
      <div class="brew-split-layout">
        <div class="brew-card" style="display: flex; flex-direction: column; gap: 16px;">
          <section>
            <h2 style="margin: 0 0 6px; font-size: 1.0625rem;">จุดรับสินค้า</h2>
            <p style="margin: 0;">เคาน์เตอร์หน้าร้าน BrewSpace · <strong>รับสินค้า ASAP</strong> (ข้อมูลเดโม D1)</p>
          </section>
          <div class="brew-field">
            <label for="checkout-note" class="brew-label">หมายเหตุถึงบาริสต้า (ไม่บังคับ)</label>
            <input id="checkout-note" class="brew-input" placeholder="เช่น แยกน้ำแข็ง ไม่รับหลอด" value="${escapeHtml(appState.checkoutNote)}" />
          </div>
          <section class="brew-alert brew-alert--warning">
            <div>
              <strong>Mock Payment (MVP)</strong>
              <p class="brew-meta" style="margin: 4px 0 0;">จำลองการชำระเงินด้วย Idempotency-Key ป้องกันการสร้างออเดอร์ซ้ำเมื่อกดหลายครั้ง (BRULE-013)</p>
            </div>
          </section>
        </div>
        <aside class="brew-summary-card">
          <h2 style="margin: 0 0 12px; font-size: 1.125rem;">รายการสรุป</h2>
          ${appState.cart.map((i) => `<div class="brew-summary-row"><span>${escapeHtml(i.name)} ×${i.qty}</span><span class="brew-price">${escapeHtml(formatThb(i.unitPrice * i.qty))}</span></div>`).join('')}
          <div class="brew-summary-row brew-summary-total"><span>รวมสุทธิ</span><span>${escapeHtml(formatThb(subtotal))}</span></div>
          <button type="button" class="brew-btn brew-btn--primary brew-btn--full" id="checkout-submit" style="margin-top: 16px;" ${appState.checkoutSubmitting || appState.forcedState === 'conflict' ? 'disabled' : ''}>
            ${appState.checkoutSubmitting ? 'กำลังสร้างออเดอร์...' : `ยืนยันและชำระเงิน ${escapeHtml(formatThb(subtotal))}`}
          </button>
        </aside>
      </div>
    `;

    document.getElementById('checkout-note')?.addEventListener('input', (e) => { appState.checkoutNote = e.target.value; });
    document.getElementById('checkout-submit')?.addEventListener('click', () => {
      appState.checkoutSubmitting = true;
      renderCheckoutPage();
      const newNum = 'BS-' + String(102 + appState.orders.length).padStart(6, '0');
      appState.orders.unshift({
        orderNumber: newNum,
        status: 'CONFIRMED',
        pickupType: 'ASAP',
        createdAt: 'เมื่อสักครู่',
        note: appState.checkoutNote,
        total: subtotal,
        items: appState.cart.map((i) => ({ name: i.name, optionsText: i.optionsText, qty: i.qty, lineTotal: i.unitPrice * i.qty }))
      });
      appState.cart = [];
      appState.checkoutNote = '';
      appState.checkoutSubmitting = false;
      syncCartCounters();
      announce(`สร้างออเดอร์ ${newNum} สำเร็จ`);
      window.location.hash = `#/orders/${newNum}`;
    });
  }

  function renderOrderTrackingPage(orderId) {
    const order = appState.orders.find((o) => o.orderNumber === orderId) || appState.orders[0];
    if (!order || appState.forcedState === 'not_found') {
      els.root.innerHTML = renderNotFoundDetail(orderId || 'UNKNOWN', { code: 'ORDER_NOT_FOUND', message: 'ไม่พบคำสั่งซื้อนี้', traceId: 'ord-404' });
      return;
    }
    const curStepIdx = ORDER_STEPS.findIndex((s) => s.key === order.status);
    const canCancel = order.status === 'PENDING_PAYMENT' || order.status === 'CONFIRMED';

    els.root.innerHTML = `
      <nav class="brew-breadcrumb"><a href="#/menu" class="brew-back-link">← กลับหน้าเมนู</a><span>/</span><span>ติดตามออเดอร์ ${escapeHtml(order.orderNumber)}</span></nav>
      <section class="brew-card" style="display: flex; flex-direction: column; gap: 20px;">
        <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px;">
          <div>
            <h1 class="brew-section-title">ออเดอร์ ${escapeHtml(order.orderNumber)}</h1>
            <p class="brew-meta" style="margin: 4px 0 0;">สั่งเมื่อ ${escapeHtml(order.createdAt)} · รับที่ร้าน (${escapeHtml(order.pickupType)})</p>
          </div>
          ${renderOrderStatusBadge(order.status)}
        </div>

        <ol class="brew-timeline" aria-label="ความคืบหน้าออเดอร์">
          ${order.status === 'CANCELLED'
            ? `<li class="brew-timeline-step brew-timeline-step--cancelled" style="grid-column: 1 / -1;"><strong>ยกเลิกออเดอร์แล้ว</strong><span class="brew-meta">คืนยอดสำรองวัตถุดิบเรียบร้อย (BRULE-007)</span></li>`
            : ORDER_STEPS.map((step, idx) => {
                const cls = idx < curStepIdx ? 'brew-timeline-step--done' : idx === curStepIdx ? 'brew-timeline-step--current' : '';
                return `<li class="brew-timeline-step ${cls}"><span>ขั้นที่ ${idx + 1}</span><strong>${escapeHtml(step.label)}</strong></li>`;
              }).join('')}
        </ol>

        <div>
          <h2 style="margin: 0 0 8px; font-size: 1.0625rem;">รายการในออเดอร์ (Snapshot)</h2>
          ${order.items.map((it) => `<div class="brew-summary-row"><span>${escapeHtml(it.name)} ×${it.qty} <span class="brew-meta">(${escapeHtml(it.optionsText)})</span></span><span class="brew-price">${escapeHtml(formatThb(it.lineTotal))}</span></div>`).join('')}
          <div class="brew-summary-row brew-summary-total"><span>ยอดรวม</span><span>${escapeHtml(formatThb(order.total))}</span></div>
        </div>

        <div style="display: flex; flex-wrap: wrap; gap: 12px;">
          ${canCancel ? `<button type="button" class="brew-btn brew-btn--danger" id="btn-cancel-order">ยกเลิกออเดอร์</button>` : ''}
          <a href="#/staff" class="brew-btn brew-btn--secondary">ดูในคิวบาริสต้า (Staff)</a>
        </div>
      </section>
    `;

    document.getElementById('btn-cancel-order')?.addEventListener('click', () => {
      openConfirmModal(
        `ยกเลิกออเดอร์ ${order.orderNumber}?`,
        'สามารถยกเลิกได้ก่อนเริ่มชง (PREPARING) และระบบจะคืนยอดสำรองวัตถุดิบโดยอัตโนมัติ',
        () => {
          order.status = 'CANCELLED';
          renderOrderTrackingPage(order.orderNumber);
          announce(`ยกเลิกออเดอร์ ${order.orderNumber} แล้ว`);
        }
      );
    });
  }

  function renderLoginPage() {
    const isReg = appState.authTab === 'register';
    const errs = appState.authErrors || {};
    els.root.innerHTML = `
      <div class="brew-auth-wrap">
        <section class="brew-auth-card" aria-labelledby="auth-heading">
          <div class="brew-tabs" role="tablist">
            <button type="button" class="brew-tab" role="tab" aria-selected="${!isReg}" id="tab-login">เข้าสู่ระบบ</button>
            <button type="button" class="brew-tab" role="tab" aria-selected="${isReg}" id="tab-register">สมัครสมาชิก</button>
          </div>
          <h1 id="auth-heading" class="brew-section-title">${isReg ? 'สร้างบัญชี BrewSpace' : 'เข้าสู่ระบบลูกค้า'}</h1>
          ${errs.form ? `<div class="brew-alert brew-alert--error" role="alert">${escapeHtml(errs.form)}</div>` : ''}
          <form id="auth-form" novalidate style="display: flex; flex-direction: column; gap: 14px;">
            ${isReg ? `
              <div class="brew-field">
                <label for="auth-name" class="brew-label">ชื่อ-นามสกุล</label>
                <input id="auth-name" class="brew-input" placeholder="เช่น นภัสวรรณ ใจดี" aria-invalid="${Boolean(errs.name)}" aria-describedby="err-name" />
                ${errs.name ? `<p id="err-name" class="brew-field-error">${escapeHtml(errs.name)}</p>` : ''}
              </div>` : ''}
            <div class="brew-field">
              <label for="auth-email" class="brew-label">อีเมล</label>
              <input id="auth-email" type="email" class="brew-input" placeholder="name@example.com" aria-invalid="${Boolean(errs.email)}" aria-describedby="err-email" />
              ${errs.email ? `<p id="err-email" class="brew-field-error">${escapeHtml(errs.email)}</p>` : ''}
            </div>
            <div class="brew-field">
              <label for="auth-pass" class="brew-label">รหัสผ่าน</label>
              <div class="brew-password-wrap">
                <input id="auth-pass" type="${appState.showPassword ? 'text' : 'password'}" class="brew-input" placeholder="อย่างน้อย 8 ตัวอักษร" aria-invalid="${Boolean(errs.pass)}" aria-describedby="err-pass" />
                <button type="button" class="brew-password-toggle" id="toggle-pass" aria-pressed="${appState.showPassword}">${appState.showPassword ? 'ซ่อน' : 'แสดง'}</button>
              </div>
              ${errs.pass ? `<p id="err-pass" class="brew-field-error">${escapeHtml(errs.pass)}</p>` : ''}
            </div>
            <button type="submit" class="brew-btn brew-btn--primary brew-btn--full">${isReg ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'}</button>
          </form>
        </section>
      </div>
    `;

    document.getElementById('tab-login')?.addEventListener('click', () => { appState.authTab = 'login'; appState.authErrors = {}; renderLoginPage(); });
    document.getElementById('tab-register')?.addEventListener('click', () => { appState.authTab = 'register'; appState.authErrors = {}; renderLoginPage(); });
    document.getElementById('toggle-pass')?.addEventListener('click', () => { appState.showPassword = !appState.showPassword; renderLoginPage(); });
    document.getElementById('auth-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = (document.getElementById('auth-email')?.value || '').trim();
      const pass = document.getElementById('auth-pass')?.value || '';
      const name = (document.getElementById('auth-name')?.value || '').trim();
      const nextErrs = {};
      if (isReg && !name) nextErrs.name = 'กรุณากรอกชื่อผู้ใช้งาน';
      if (!email || !email.includes('@')) nextErrs.email = 'กรุณากรอกอีเมลให้ถูกต้อง';
      if (pass.length < 8) nextErrs.pass = 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร';
      if (Object.keys(nextErrs).length > 0) {
        appState.authErrors = nextErrs;
        renderLoginPage();
        return;
      }
      appState.authErrors = {};
      appState.user = { loggedIn: true, name: name || appState.user.name, email, role: 'Customer' };
      announce('เข้าสู่ระบบสำเร็จ');
      window.location.hash = '#/account';
    });
  }

  function renderAccountPage() {
    els.root.innerHTML = `
      <h1 class="brew-section-title" style="margin-top: 24px; margin-bottom: 16px;">บัญชีของฉันและประวัติออเดอร์</h1>
      <div class="brew-split-layout">
        <section class="brew-card" style="display: flex; flex-direction: column; gap: 12px;">
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;">
            <div>
              <h2 style="margin: 0; font-size: 1.125rem;">${escapeHtml(appState.user.name)}</h2>
              <p class="brew-meta" style="margin: 4px 0 0;">${escapeHtml(appState.user.email)} · ${escapeHtml(appState.user.role)}</p>
            </div>
            <a href="#/login" class="brew-btn brew-btn--secondary">สลับบัญชี / เข้าสู่ระบบ</a>
          </div>
        </section>
        <section class="brew-card" style="display: flex; flex-direction: column; gap: 12px;">
          <h2 style="margin: 0; font-size: 1.125rem;">ประวัติคำสั่งซื้อล่าสุด (${appState.orders.length})</h2>
          ${appState.orders.map((o) => `
            <div class="brew-order-card">
              <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;">
                <strong>${escapeHtml(o.orderNumber)}</strong>
                ${renderOrderStatusBadge(o.status)}
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                <span class="brew-meta">${escapeHtml(o.createdAt)} · ${o.items.length} รายการ</span>
                <span class="brew-price">${escapeHtml(formatThb(o.total))}</span>
              </div>
              <a href="#/orders/${encodeURIComponent(o.orderNumber)}" class="brew-btn brew-btn--secondary">ติดตามสถานะ</a>
            </div>
          `).join('')}
        </section>
      </div>
    `;
  }

  function renderPortalShell(activeSection, title, bodyHtml) {
    return `
      <div class="brew-portal">
        <aside class="brew-sidebar ${appState.sidebarOpen ? 'brew-sidebar--open' : ''}" aria-label="เมนูพอร์ทัลร้าน">
          <div class="brew-sidebar-mobile-bar">
            <strong>เมนูจัดการร้าน</strong>
            <button type="button" class="brew-btn brew-btn--secondary" id="portal-drawer-toggle" aria-expanded="${appState.sidebarOpen}">
              ${appState.sidebarOpen ? 'ปิดเมนู' : 'เปิดเมนู'}
            </button>
          </div>
          <nav class="brew-sidebar-nav">
            <a href="#/staff" class="brew-nav-link ${activeSection === 'staff' ? 'brew-nav-link--active' : ''}">คิวบาริสต้า (Staff)</a>
            <a href="#/admin" class="brew-nav-link ${activeSection === 'admin' ? 'brew-nav-link--active' : ''}">สินค้าและสต็อก (Admin)</a>
            <a href="#/owner" class="brew-nav-link ${activeSection === 'owner' ? 'brew-nav-link--active' : ''}">รายงานและ Audit (Owner)</a>
            <a href="#/menu" class="brew-nav-link">กลับหน้าร้านลูกค้า</a>
          </nav>
        </aside>
        <div class="brew-portal-main">
          <h1 class="brew-section-title">${escapeHtml(title)}</h1>
          ${bodyHtml}
        </div>
      </div>
    `;
  }

  function renderStaffPage() {
    const cols = [
      { status: 'CONFIRMED', title: 'Confirmed (รอทำ)', actionLabel: 'เริ่มชง', next: 'PREPARING' },
      { status: 'PREPARING', title: 'Preparing (กำลังชง)', actionLabel: 'พร้อมรับแล้ว', next: 'READY_FOR_PICKUP' },
      { status: 'READY_FOR_PICKUP', title: 'Ready (รอรับ)', actionLabel: 'ส่งมอบสำเร็จ', next: 'COMPLETED' }
    ];
    const kanbanHtml = `
      <p class="brew-meta" style="margin: 0;">เปลี่ยนสถานะด้วยปุ่มชัดเจนตามลำดับกฎฝั่งเซิร์ฟเวอร์ (ไม่มีการลากข้ามขั้น · §12.4)</p>
      <div class="brew-kanban">
        ${cols.map((col) => {
          const list = appState.orders.filter((o) => o.status === col.status);
          return `
            <section class="brew-kanban-col" aria-label="${escapeHtml(col.title)}">
              <h2 style="margin: 0; font-size: 1rem;">${escapeHtml(col.title)} (${list.length})</h2>
              ${list.length === 0 ? `<p class="brew-meta" style="margin: 0;">ไม่มีคิวในสถานะนี้</p>` : list.map((o) => `
                <article class="brew-order-card">
                  <div style="display: flex; justify-content: space-between;"><strong>${escapeHtml(o.orderNumber)}</strong><span class="brew-meta">${escapeHtml(o.createdAt)}</span></div>
                  ${o.items.map((it) => `<div class="brew-meta">${it.qty}× ${escapeHtml(it.name)} — ${escapeHtml(it.optionsText)}</div>`).join('')}
                  <button type="button" class="brew-btn brew-btn--primary" data-staff-next="${escapeHtml(o.orderNumber)}" data-next-status="${col.next}">${escapeHtml(col.actionLabel)}</button>
                </article>
              `).join('')}
            </section>
          `;
        }).join('')}
      </div>
    `;
    els.root.innerHTML = renderPortalShell('staff', 'Barista Order Queue', kanbanHtml);
    attachPortalToggle();
    document.querySelectorAll('[data-staff-next]').forEach((b) => b.addEventListener('click', () => {
      const ord = appState.orders.find((o) => o.orderNumber === b.getAttribute('data-staff-next'));
      if (ord) {
        ord.status = b.getAttribute('data-next-status');
        renderStaffPage();
        announce(`อัปเดตออเดอร์ ${ord.orderNumber} แล้ว`);
      }
    }));
  }

  function renderAdminPage() {
    const body = `
      ${appState.adminAdjustError ? `<div class="brew-alert brew-alert--error" role="alert">${escapeHtml(appState.adminAdjustError)}</div>` : ''}
      <section class="brew-card" style="display: flex; flex-direction: column; gap: 12px;">
        <h2 style="margin: 0; font-size: 1.125rem;">สต็อกวัตถุดิบ (available = on_hand - reserved)</h2>
        <div class="brew-table-wrap" tabindex="0" role="region" aria-label="ตารางสต็อกวัตถุดิบ">
          <table class="brew-table">
            <thead><tr><th>วัตถุดิบ</th><th>On Hand</th><th>Reserved</th><th>Available</th><th>สถานะ</th><th>ปรับรับ/ตัด</th></tr></thead>
            <tbody>
              ${appState.ingredients.map((ing) => {
                const avail = ing.onHand - ing.reserved;
                const low = avail < ing.minThreshold;
                return `
                  <tr>
                    <td><strong>${escapeHtml(ing.name)}</strong></td>
                    <td>${ing.onHand}</td>
                    <td>${ing.reserved}</td>
                    <td><strong>${avail}</strong></td>
                    <td>${low ? '<span class="brew-badge brew-badge--warning">⚠ ใกล้หมด</span>' : '<span class="brew-badge brew-badge--success">✓ ปกติ</span>'}</td>
                    <td>
                      <div style="display: flex; gap: 8px;">
                        <button type="button" class="brew-btn brew-btn--secondary" data-ing-delta="200" data-ing-id="${ing.id}">+200</button>
                        <button type="button" class="brew-btn brew-btn--secondary" data-ing-delta="-200" data-ing-id="${ing.id}">-200</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </section>
      <section class="brew-card" style="display: flex; flex-direction: column; gap: 12px;">
        <h2 style="margin: 0; font-size: 1.125rem;">รายการสินค้าในเมนู</h2>
        <div class="brew-table-wrap" tabindex="0" role="region" aria-label="ตารางรายการสินค้าในเมนู">
          <table class="brew-table">
            <thead><tr><th>ชื่อเมนู</th><th>ราคา (THB)</th><th>สถานะขาย</th></tr></thead>
            <tbody>
              ${MOCK_PRODUCTS.map((p) => `<tr><td>${escapeHtml(p.name)}</td><td class="brew-price">${escapeHtml(formatThb(p.price))}</td><td>${renderAvailabilityBadge(p.available)}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;
    els.root.innerHTML = renderPortalShell('admin', 'Admin — เมนูและคลังวัตถุดิบ', body);
    attachPortalToggle();
    document.querySelectorAll('[data-ing-id]').forEach((b) => b.addEventListener('click', () => {
      const ing = appState.ingredients.find((x) => x.id === b.getAttribute('data-ing-id'));
      const delta = Number(b.getAttribute('data-ing-delta'));
      if (!ing) return;
      if (ing.onHand + delta < ing.reserved) {
        appState.adminAdjustError = `ไม่สามารถลด ${ing.name} ต่ำกว่ายอดสำรอง (${ing.reserved}) ได้ (BRULE-018)`;
        renderAdminPage();
        return;
      }
      appState.adminAdjustError = '';
      ing.onHand += delta;
      renderAdminPage();
      announce(`ปรับยอด ${ing.name} สำเร็จ`);
    }));
  }

  function renderOwnerPage() {
    const body = `
      <div class="brew-chips" role="group" aria-label="ช่วงเวลารายงาน">
        <button type="button" class="brew-chip ${appState.ownerRange === 'today' ? 'brew-chip--active' : ''}" data-range="today">วันนี้</button>
        <button type="button" class="brew-chip ${appState.ownerRange === '7d' ? 'brew-chip--active' : ''}" data-range="7d">7 วันล่าสุด</button>
        <button type="button" class="brew-chip ${appState.ownerRange === '30d' ? 'brew-chip--active' : ''}" data-range="30d">30 วันล่าสุด</button>
      </div>
      <div class="brew-kpi-grid">
        <div class="brew-kpi-card"><span class="brew-meta">ยอดขายรวม (Gross Revenue)</span><span class="brew-kpi-value">${appState.ownerRange === 'today' ? '฿4,850.00' : '฿32,490.00'}</span></div>
        <div class="brew-kpi-card"><span class="brew-meta">จำนวนออเดอร์สำเร็จ</span><span class="brew-kpi-value">${appState.ownerRange === 'today' ? '42' : '298'}</span></div>
        <div class="brew-kpi-card"><span class="brew-meta">กำไรขั้นต้นวัตถุดิบโดยประมาณ (ไม่ใช่กำไรสุทธิ)</span><span class="brew-kpi-value">64.2%</span></div>
        <div class="brew-kpi-card"><span class="brew-meta">วัตถุดิบใกล้หมด</span><span class="brew-kpi-value">${appState.ingredients.filter((i) => i.onHand - i.reserved < i.minThreshold).length} รายการ</span></div>
      </div>
      <section class="brew-card">
        <h2 style="margin: 0 0 12px; font-size: 1.125rem;">แนวโน้มยอดขาย (บาท · Asia/Bangkok)</h2>
        <svg viewBox="0 0 560 160" role="img" aria-label="กราฟแท่งยอดขาย 7 วันล่าสุด จันทร์ถึงอาทิตย์" style="width: 100%; max-height: 180px;">
          <rect x="20" y="60" width="44" height="80" rx="6" fill="#65734B" /><text x="42" y="154" text-anchor="middle" font-size="12" fill="#241C18">จ</text>
          <rect x="96" y="42" width="44" height="98" rx="6" fill="#3E2723" /><text x="118" y="154" text-anchor="middle" font-size="12" fill="#241C18">อ</text>
          <rect x="172" y="54" width="44" height="86" rx="6" fill="#65734B" /><text x="194" y="154" text-anchor="middle" font-size="12" fill="#241C18">พ</text>
          <rect x="248" y="34" width="44" height="106" rx="6" fill="#3E2723" /><text x="270" y="154" text-anchor="middle" font-size="12" fill="#241C18">พฤ</text>
          <rect x="324" y="20" width="44" height="120" rx="6" fill="#3E2723" /><text x="346" y="154" text-anchor="middle" font-size="12" fill="#241C18">ศ</text>
          <rect x="400" y="12" width="44" height="128" rx="6" fill="#3E2723" /><text x="422" y="154" text-anchor="middle" font-size="12" fill="#241C18">ส</text>
          <rect x="476" y="26" width="44" height="114" rx="6" fill="#65734B" /><text x="498" y="154" text-anchor="middle" font-size="12" fill="#241C18">อา</text>
        </svg>
      </section>
      <section class="brew-card" style="display: flex; flex-direction: column; gap: 12px;">
        <h2 style="margin: 0; font-size: 1.125rem;">สิทธิ์พนักงาน (ยืนยันก่อนเปลี่ยนบทบาท)</h2>
        <div class="brew-table-wrap" tabindex="0" role="region" aria-label="ตารางสิทธิ์พนักงาน">
          <table class="brew-table">
            <thead><tr><th>พนักงาน</th><th>อีเมล</th><th>บทบาท</th><th>การจัดการ</th></tr></thead>
            <tbody>
              ${appState.staffMembers.map((st) => `
                <tr>
                  <td>${escapeHtml(st.name)}</td>
                  <td>${escapeHtml(st.email)}</td>
                  <td><span class="brew-badge brew-badge--neutral">${escapeHtml(st.role)}</span></td>
                  <td><button type="button" class="brew-btn brew-btn--secondary" data-role-toggle="${st.id}">สลับ Barista/Admin</button></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </section>
      <section class="brew-card" style="display: flex; flex-direction: column; gap: 12px;">
        <h2 style="margin: 0; font-size: 1.125rem;">Audit Logs (Read-only · Append-only)</h2>
        <div class="brew-table-wrap" tabindex="0" role="region" aria-label="ตารางบันทึก Audit Logs">
          <table class="brew-table">
            <thead><tr><th>เวลา</th><th>ผู้ดำเนินการ</th><th>เหตุการณ์</th><th>รายละเอียด</th></tr></thead>
            <tbody>
              ${appState.auditLogs.map((l) => `<tr><td><span class="brew-trace-code">${escapeHtml(l.time)}</span></td><td>${escapeHtml(l.actor)}</td><td>${escapeHtml(l.action)}</td><td>${escapeHtml(l.target)}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;
    els.root.innerHTML = renderPortalShell('owner', 'Owner — รายงานยอดขายและ Audit', body);
    attachPortalToggle();
    document.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => { appState.ownerRange = b.getAttribute('data-range'); renderOwnerPage(); }));
    document.querySelectorAll('[data-role-toggle]').forEach((b) => b.addEventListener('click', () => {
      const st = appState.staffMembers.find((x) => x.id === b.getAttribute('data-role-toggle'));
      if (!st) return;
      const nextRole = st.role === 'Barista' ? 'Admin' : 'Barista';
      openConfirmModal(`เปลี่ยนสิทธิ์ของ ${st.name}?`, `ยืนยันเปลี่ยนบทบาทจาก ${st.role} เป็น ${nextRole} และบันทึกใน Audit Log`, () => {
        st.role = nextRole;
        appState.auditLogs.unshift({ time: 'เมื่อสักครู่', actor: 'owner@brewspace', action: 'ROLE_UPDATE', target: `${st.name} → ${nextRole}` });
        renderOwnerPage();
        announce(`เปลี่ยนสิทธิ์ ${st.name} เป็น ${nextRole} แล้ว`);
      });
    }));
  }

  function attachPortalToggle() {
    document.getElementById('portal-drawer-toggle')?.addEventListener('click', () => {
      appState.sidebarOpen = !appState.sidebarOpen;
      renderCurrentRoute();
    });
  }

  function attachCatalogListeners() {
    const searchInput = document.getElementById('menu-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        appState.searchQuery = e.target.value;
        const caret = e.target.selectionStart;
        if (appState.lastListResponse) {
          renderCatalogPage(appState.lastListResponse);
          const next = document.getElementById('menu-search');
          if (next) { next.focus(); if (typeof caret === 'number') next.setSelectionRange(caret, caret); }
        }
      });
    }
    document.querySelectorAll('[data-filter]').forEach((btn) => btn.addEventListener('click', () => {
      appState.availabilityFilter = btn.getAttribute('data-filter') || 'all';
      if (appState.lastListResponse) renderCatalogPage(appState.lastListResponse);
    }));
    document.querySelectorAll('[data-action]').forEach((btn) => btn.addEventListener('click', () => {
      const act = btn.getAttribute('data-action');
      if (act === 'clear-filters') { appState.searchQuery = ''; appState.availabilityFilter = 'all'; if (appState.lastListResponse) renderCatalogPage(appState.lastListResponse); }
      else if (act === 'reload-list') { appState.forcedState = 'normal'; els.stateSelect.value = 'normal'; renderCurrentRoute(); }
      else if (act === 'prev-page' && appState.page > 0) { appState.page -= 1; renderCurrentRoute(); }
      else if (act === 'next-page') { appState.page += 1; renderCurrentRoute(); }
    }));
  }

  function parseRoute() {
    const hash = window.location.hash || '#/menu';
    const detailMatch = hash.match(/^#\/menu\/([^/?#]+)$/);
    if (detailMatch) return { view: 'detail', id: decodeURIComponent(detailMatch[1]) };
    const orderMatch = hash.match(/^#\/orders\/([^/?#]+)$/);
    if (orderMatch) return { view: 'orders', id: decodeURIComponent(orderMatch[1]) };
    if (hash.startsWith('#/cart')) return { view: 'cart' };
    if (hash.startsWith('#/checkout')) return { view: 'checkout' };
    if (hash.startsWith('#/login') || hash.startsWith('#/register')) return { view: 'login' };
    if (hash.startsWith('#/account')) return { view: 'account' };
    if (hash.startsWith('#/staff')) return { view: 'staff' };
    if (hash.startsWith('#/admin')) return { view: 'admin' };
    if (hash.startsWith('#/owner')) return { view: 'owner' };
    return { view: 'menu' };
  }

  function updateNavHighlight(view) {
    const key = view === 'detail' ? 'menu' : ['staff', 'admin', 'owner'].includes(view) ? 'portal' : view;
    document.querySelectorAll('[data-nav]').forEach((el) => {
      if (el.getAttribute('data-nav') === key) el.setAttribute('aria-current', 'page');
      else el.removeAttribute('aria-current');
    });
  }

  async function renderCurrentRoute() {
    const route = parseRoute();
    updateNavHighlight(route.view);

    if (route.view === 'detail') {
      els.root.innerHTML = renderLoadingDetail();
      const result = await fetchProductDetail(route.id);
      renderDetailPage(route.id, result);
      return;
    }
    if (route.view === 'cart') { renderCartPage(); return; }
    if (route.view === 'checkout') { renderCheckoutPage(); return; }
    if (route.view === 'orders') { renderOrderTrackingPage(route.id); return; }
    if (route.view === 'login') { renderLoginPage(); return; }
    if (route.view === 'account') { renderAccountPage(); return; }
    if (route.view === 'staff') { renderStaffPage(); return; }
    if (route.view === 'admin') { renderAdminPage(); return; }
    if (route.view === 'owner') { renderOwnerPage(); return; }

    if (appState.forcedState === 'not_found') {
      const missingId = '00000000-0000-4000-8000-000000000404';
      renderDetailPage(missingId, await fetchProductDetail(missingId));
      return;
    }

    els.root.innerHTML = renderLoadingCatalog();
    const res = await fetchProducts(appState.page, appState.size);
    appState.lastListResponse = res;
    renderCatalogPage(res);
  }

  function init() {
    els.modeMock?.addEventListener('click', () => {
      appState.sourceMode = 'mock'; appState.page = 0;
      els.modeMock.setAttribute('aria-pressed', 'true'); els.modeLive.setAttribute('aria-pressed', 'false');
      renderCurrentRoute();
    });
    els.modeLive?.addEventListener('click', () => {
      appState.sourceMode = 'live'; appState.page = 0;
      els.modeMock.setAttribute('aria-pressed', 'false'); els.modeLive.setAttribute('aria-pressed', 'true');
      renderCurrentRoute();
    });
    els.routeSelect?.addEventListener('change', (e) => { window.location.hash = e.target.value; });
    els.stateSelect?.addEventListener('change', (e) => { appState.forcedState = e.target.value; renderCurrentRoute(); });
    els.pageSizeSelect?.addEventListener('change', (e) => { appState.size = Number(e.target.value) || 20; appState.page = 0; renderCurrentRoute(); });

    els.modalCancel?.addEventListener('click', closeConfirmModal);
    els.modalOk?.addEventListener('click', () => { const cb = modalConfirmCallback; closeConfirmModal(); if (cb) cb(); });
    document.addEventListener('keydown', handleModalKeydown);

    window.addEventListener('hashchange', renderCurrentRoute);
    syncCartCounters();
    renderCurrentRoute();
  }

  init();
})();
