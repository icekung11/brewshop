# BrewSpace — UI/UX Documentation & Full MVP Flow Guide

> เอกสารคู่มือ UX Flows, Responsive Screen States, Accessibility และ Token Integration สำหรับทุกบทบาท  
> Stylesheet กลาง: [frontend/src/styles/brew.css](../../frontend/src/styles/brew.css) | Tailwind Theme Bridge: [frontend/src/styles/index.css](../../frontend/src/styles/index.css) | Tokens: [design-tokens.md](./design-tokens.md)

---

## 1. สารบัญไฟล์ในชุด UI/UX

| ไฟล์ | คำอธิบาย |
|---|---|
| [frontend/src/styles/index.css](../../frontend/src/styles/index.css) | Tailwind v4 `@theme inline` เชื่อม `--color-*`, `--font-*`, `--radius-*` กับ `--brew-*` ใน `brew.css` (Single source of truth) |
| [frontend/src/styles/brew.css](../../frontend/src/styles/brew.css) | Design System stylesheet หลัก (`:root` tokens + `@layer base` / `@layer components` + unlayered high-contrast `:focus-visible`) |
| [docs/ui/design-tokens.md](./design-tokens.md) | Token architecture, WCAG 2.2 AA Contrast Matrix (Text ≥ 4.5:1 & UI/Focus ≥ 3.0:1), Role Consistency และ Component Specs |
| [docs/ui/prototype/index.html](./prototype/index.html) | Interactive Responsive Prototype ครบทุก Journey (Menu, Detail, Cart, Checkout, Tracking, Login/Account, Staff, Admin, Owner) |
| [docs/ui/prototype/app.js](./prototype/app.js) | Prototype state machine, Mock/Live API `:8080` toggle, keyboard-scrollable tables และ focus-trap modal |
| [docs/ui/prototype/serve.mjs](./prototype/serve.mjs) | เซิร์ฟเวอร์ Node สำหรับเปิดดู Prototype ในเครื่อง (`http://127.0.0.1:4173/docs/ui/prototype/`) |
| [docs/ui/prototype/verify.mjs](./prototype/verify.mjs) | ชุดตรวจอัตโนมัติด้วย `node --test` (Tokens, `@theme inline`, Contrast ≥ 4.5:1 / ≥ 3.0:1, Responsive Guards, A11y & Flows) |

---

## 2. Sitemap & User Flows (ครบทั้ง Customer & Staff/Admin/Owner)

### 2.1 Customer Journey: Menu → Detail → Cart → Checkout → Tracking

```text
[Menu #/menu]
   ├─ Loading (Skeleton 4:3) / Empty / Error 500 + Retry
   ├─ ค้นหา + กรองสถานะ + Pagination (page/size)
   ▼
[Product Detail #/menu/:id]
   ├─ 404 Not Found ({code, message, fieldErrors, traceId}) + ปุ่มกลับเมนู
   ├─ ปรับตัวเลือก: Size (S/M/L), Sweetness (0/25/50/100%), Milk, Extras, QuantityStepper
   ├─ คำนวณราคาประมาณการแบบเรียลไทม์ + กด "เพิ่มลงตะกร้า" (อัปเดต aria-live)
   ▼
[Cart #/cart]
   ├─ รายการสินค้าซ้าย + Sticky PriceSummary ขวา (Mobile มี Sticky Checkout Bar)
   ├─ เพิ่ม/ลดจำนวน, ลบรายการ (ปุ่มลบสี error ชัดเจน), แสดงกรณีตะกร้าว่าง
   ├─ กด "ไปหน้าชำระเงิน" (Server จะคำนวณราคาและตรวจสต็อกอีกครั้งตาม BRULE-004)
   ▼
[Checkout #/checkout]
   ├─ จุดรับสินค้า (ASAP) + หมายเหตุ + Mock Payment + ป้องกันกดซ้ำ (Idempotency)
   ├─ จำลอง 409 Conflict (ราคาเปลี่ยน/สต็อกไม่พอ) → แจ้งวิธีแก้ + กลับตะกร้า
   ├─ กด "ยืนยันและชำระเงิน ฿..." → สร้างออเดอร์ BS-xxxxxx
   ▼
[Order Tracking #/orders/:id]
   ├─ OrderTimeline: PENDING_PAYMENT → CONFIRMED → PREPARING → READY_FOR_PICKUP → COMPLETED / CANCELLED
   ├─ แสดงปุ่ม "ยกเลิกออเดอร์" เฉพาะสถานะก่อน PREPARING (BRULE-007)
   └─ กดยกเลิก → เปิด ConfirmationDialog (Focus trap + Escape + คืน focus เมื่อปิด)
```

### 2.2 Authentication & Account (`#/login`, `#/account`)
- Card กึ่งกลางหน้า (`max-width: 440px`) สลับแท็บ **เข้าสู่ระบบ / สมัครสมาชิก**
- Inline validation พร้อม `aria-invalid="true"` และ `aria-describedby`, ปุ่มแสดง/ซ่อนรหัสผ่าน (`>= 44×44px`), ข้อความผิดพลาดทั่วไปเมื่อ login ไม่ผ่าน
- หน้าบัญชีแสดงข้อมูลโปรไฟล์และประวัติออเดอร์พร้อมลิงก์เข้า Tracking

### 2.3 Operational Portals (`#/staff`, `#/admin`, `#/owner`)
- **Staff / Barista (`#/staff`):** Kanban 3 คอลัมน์ (`Confirmed`, `Preparing`, `Ready`) มีเวลารอคิว, รายละเอียดเครื่องดื่มที่ปรับแต่ง, และปุ่มเปลี่ยนสถานะชัดเจน (`เริ่มเตรียม`, `พร้อมรับแล้ว`, `ส่งมอบแล้ว`) — ไม่มี drag-and-drop ที่เปลี่ยนข้ามกฎได้
- **Admin (`#/admin`):** จัดการเมนูและวัตถุดิบในตารางที่เลื่อนแนวนอนได้ (`overflow-x: auto` / `.brew-table-wrap` พร้อม `tabindex="0"`) มี Low-stock flag (`on_hand - reserved`) และฟอร์มปรับสต็อกที่ห้ามลด `on_hand` ต่ำกว่า `reserved` (`BRULE-018`)
- **Owner (`#/owner`):** ตัวกรองช่วงเวลา (`input[type="date"]` พร้อม `min-width: 0` กันล้นมือถือ), KPI cards, แผนภูมิ/สรุปยอดขาย และ Audit Log แบบ Read-only

---

## 3. Responsive Screen States, Overflow Prevention & Accessibility Audit

| Breakpoint | Grid & Navigation | Overflow & Focus Guarantees |
|---|---|---|
| **360px – 767px (Mobile)** | 4-col grid, 2-col product cards, Bottom Navigation, Portal sidebar drawer | `overflow-x: clip`, `.brew-input` มี `min-width: 0; max-width: 100%` (กัน `<select>`/`date` ล้นใน `grid-cols-2`), `.brew-badge` ห่อข้อความได้ไม่ล้นการ์ด 2 คอลัมน์, `.brew-footer` เว้นระยะล่างพ้น Bottom Nav |
| **768px – 1023px (Tablet)** | 8-col grid, 3-col product cards, Top Header Nav (wrap-safe), 2-col split detail | `.brew-header-inner` และ `.brew-nav` รองรับ `flex-wrap` + `max-width` กันลิงก์หลายบทบาท (Staff/Admin/Owner) ล้นแถบบน |
| **1024px – 1440px (Desktop)** | 12-col grid (`max-width: 1280px`), 4-col product cards, Sticky Cart Summary, 3-col Kanban | ไม่ล้น `1280px`, ตารางอยู่ใน scroll container, Tailwind `@layer utilities` ไม่ถูก `.brew-*` ใน `@layer components` ทับ |

- **WCAG 2.2 AA (`NFR-033`, `TC-15`):**
  - Skip Link แรกสุด, Landmarks (`header`, `nav`, `main`, `footer`), `aria-live="polite"`, `prefers-reduced-motion`
  - ข้อความทุกคู่สี ≥ `4.5:1`; ขอบ UI controls (`--brew-border-control: #857A70`) ≥ `3.0:1` (3.82–4.19:1)
  - โฟกัส `:focus-visible` คมชัด 3px + halo ทั้งบนพื้นสว่าง (`#525E3C`, 5.70–6.94:1) และพื้นเข้มอย่าง `.brew-footer` / `.proto-bar` (`#F8F4ED`, 12.61–15.27:1)
  - Touch targets ≥ `44×44px` รวมถึงปุ่มแสดง/ซ่อนรหัสผ่านและแถบควบคุมต้นแบบ
  - สถานะมีไอคอน+ข้อความร่วมเสมอ ไม่พึ่งสีอย่างเดียว

### หมายเหตุส่งต่อ Frontend (อยู่นอกขอบเขต `frontend/src/styles` และ `docs/ui`)
- **โลโก้ใหม่ (2026-12-17):** ใช้ `<BrandLogo />` จาก [BrandLogo.tsx](../../frontend/src/components/BrandLogo.tsx) เท่านั้น (props: `variant="default" | "onDark"`, `showTagline`, `size`; มี `BrandMark` สำหรับสัญลักษณ์อย่างเดียว) — header ใน `Layout.tsx` ใช้ `<BrandLogo />` ภายใน `.brew-brand` พร้อม `aria-label`, footer ใช้ `variant="onDark" showTagline={false}`; favicon อยู่ที่ `frontend/public/favicon.svg` ห้าม inline SVG ถ้วยกาแฟเดิมหรือข้อความ `BREWSPACE` กลับมา (`.brew-brand-mark` เลิกใช้แล้ว)
- หน้า TSX สามารถทยอยเปลี่ยน arbitrary hex classes (เช่น `border-[#DED6CC]`, `bg-[#F8F4ED]`, `text-[#3E2723]`) มาใช้ Tailwind `@theme` utilities (`border-border`, `bg-background`, `text-primary`, `text-foreground`, `text-muted`, `text-error`, `text-success`) ได้ทันทีโดยไม่เปลี่ยนค่าสี
- บนมือถือ (`< 768px`) `Layout.tsx` ซ่อน `.brew-nav` และแสดง `.brew-bottom-nav` (4 ลิงก์ลูกค้า) — หากต้องการให้ Staff/Admin/Owner สลับพอร์ทัลบนมือถือโดยตรง แนะนำเพิ่มลิงก์พอร์ทัลในหน้า `AccountPage` หรือ Mobile menu ของ `Layout.tsx`

---

## 4. วิธีรัน Prototype และชุดตรวจในเครื่อง

```powershell
# 1) รันชุดตรวจ Design Tokens, Tailwind Bridge, Contrast, Responsive & Flows
node --test docs/ui/prototype/verify.mjs

# 2) เปิด Prototype Server ในเครื่อง
node docs/ui/prototype/serve.mjs
# เปิดเบราว์เซอร์ไปที่ http://127.0.0.1:4173/docs/ui/prototype/

# 3) รันทดสอบและบิลด์ React Frontend
Set-Location frontend; npm.cmd test; npm.cmd run build
```
