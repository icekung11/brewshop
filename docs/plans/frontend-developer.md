# แผนงาน Frontend Developer — BrewSpace (รอบที่ 1: Catalog & Product Detail)

> **บทบาท:** Frontend Developer  
> **สถานะ:** Implementation Phase (Round 1)  
> **อ้างอิงหลัก:** [BrewSpace-Project-Plan.md](../../BrewSpace-Project-Plan.md)

---

## 1. ขอบเขตงานรอบแรก (Round 1 Scope)

รอบแรกมุ่งเน้นระบบ Catalog ให้เปิดดูรายการเมนูและรายละเอียดสินค้าได้ครบวงจรผ่าน React + TypeScript + Vite + Tailwind CSS เชื่อมต่อ Backend ผ่าน Vite dev proxy ไปยัง `http://localhost:8080`:

- **หน้าแรก (`/`)**: โครง Storefront หลักตามแนวทาง Modern Specialty Coffee / Warm Minimalism พร้อมข้อมูลจุดรับสินค้า (ข้อความร้าน) และลิงก์ไปยังหน้าเมนู
- **หน้ารายการเมนู (`/menu`)**:
  - ดึงข้อมูลแบบแบ่งหน้า `GET /api/v1/products?page=0&size=20`
  - ค้นหาจากชื่อ/คำอธิบายในหน้าปัจจุบัน และตัวกรองความพร้อมจำหน่าย
  - แสดงราคาสกุลเงินบาท (`THB`), สถานะพร้อมจำหน่าย/หมดชั่วคราว (ข้อความ + สัญลักษณ์)
  - รองรับ `Loading` (skeleton), `Empty`, `Error + Retry` และ `Pagination`
- **หน้ารายละเอียดสินค้า (`/menu/:id`)**:
  - ดึงข้อมูล `GET /api/v1/products/{id}`
  - แสดงชื่อ คำอธิบาย ราคา (THB) สถานะความพร้อม และปุ่มกลับหน้ารายการ
  - รองรับ `Loading` (skeleton), `404 Not Found` (แสดง `code`, `message`, `traceId` จาก API ถ้ามี), และ `Error + Retry`
- **คุณภาพ UI/UX & Accessibility (อ้างอิง NFR-029, NFR-031, NFR-032, NFR-033)**:
  - Responsive 360px–1440px ไม่มี horizontal overflow
  - ภาษาไทยเป็นหลัก, focus ring ชัดเจน, keyboard navigation (`Tab`, `Enter`), ปุ่ม/ลิงก์ขนาดสัมผัส ≥ 44px
  - รูปแบบสีและฟอนต์อ้างอิง §12.2 และ import `frontend/src/styles/brew.css` ของ UI/UX Designer

### นอกขอบเขตรอบแรก (รอรอบถัดไป)
- Auth (`/login`, `/register`, `/account`), Cart (`/cart`), Checkout (`/checkout`), Order Tracking (`/orders/:id`), Staff/Admin/Owner Portals

---

## 2. สัญญา API ร่วม (Round 1 Contract)

| Endpoint | Method | Response / Error Contract |
|---|---|---|
| `/api/v1/products?page=0&size=20` | `GET` | `{ content: [{ id, name, description, price, available }], page, size, totalElements }` |
| `/api/v1/products/{id}` | `GET` | `{ id, name, description, price, available }` (`id` = UUID, `price` = ตัวเลขบาท) |
| Error (`400`/`404`/`500`) | - | `{ code, message, fieldErrors, traceId }` |

> การเรียกจาก Browser ใช้ relative path `/api/v1/...` และตั้งค่า Vite `server.proxy['/api'] -> http://localhost:8080`

---

## 3. รายชื่อไฟล์ที่รับผิดชอบ (Frontend Only)

**ข้อยกเว้นสำคัญ:** ไม่สร้างหรือแก้ไข `frontend/src/styles/brew.css` (เป็นไฟล์ของ UI/UX Designer) แต่ทำการ `import './styles/brew.css'` ใน `frontend/src/main.tsx`

- `frontend/package.json`
- `frontend/index.html`
- `frontend/tsconfig.json`, `frontend/tsconfig.app.json`, `frontend/tsconfig.node.json`
- `frontend/vite.config.ts`
- `frontend/src/styles/index.css` (Tailwind CSS entry และ fallback tokens §12.2)
- `frontend/src/main.tsx` (import `./styles/index.css` และ `./styles/brew.css`)
- `frontend/src/app/App.tsx`, `frontend/src/app/Layout.tsx`
- `frontend/src/lib/api/types.ts`, `frontend/src/lib/api/client.ts`, `frontend/src/lib/api/products.ts`
- `frontend/src/lib/utils/currency.ts`
- `frontend/src/components/AsyncState.tsx`, `frontend/src/components/ProductCard.tsx`, `frontend/src/components/StatusBadge.tsx`, `frontend/src/components/Pagination.tsx`
- `frontend/src/pages/HomePage.tsx`, `frontend/src/pages/MenuPage.tsx`, `frontend/src/pages/ProductDetailPage.tsx`, `frontend/src/pages/NotFoundPage.tsx`
- `frontend/src/test/setup.ts`, `frontend/src/test/productsApi.test.ts`, `frontend/src/test/MenuPage.test.tsx`, `frontend/src/test/ProductDetailPage.test.tsx`

---

## 4. แผนการทดสอบในเครื่อง

1. **Typecheck:** `npm run typecheck` (`tsc --noEmit`)
2. **Unit & Component Tests:** `npm test` (Vitest + React Testing Library ตรวจ loading, success, empty, error retry, 404 contract, pagination และ search filter)
3. **Production Build:** `npm run build` (ต้องมี `frontend/src/styles/brew.css` จาก UI/UX Designer จึงจะ bundle สมบูรณ์; หากยังไม่มีจะรายงานเป็น blocker อย่างตรงไปตรงมา)
4. **Integration Manual Test (เมื่อ Backend + DB + UI/UX พร้อม):** เปิด Vite dev server และ Spring Boot `:8080` ทดสอบ flow `/ -> /menu -> /menu/:id` และ `/menu/non-existent-id` บน viewport 360px และ desktop 1440px
