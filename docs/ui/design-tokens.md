# BrewSpace — Design Tokens & Component Specifications (Full MVP)

> แหล่งความจริงเดียวของ Design System: [frontend/src/styles/brew.css](../../frontend/src/styles/brew.css) + Tailwind v4 `@theme inline` ใน [frontend/src/styles/index.css](../../frontend/src/styles/index.css)  
> อ้างอิงข้อกำหนด: [BrewSpace-Project-Plan.md](../../BrewSpace-Project-Plan.md) §12.1–§12.6, NFR-029, NFR-033, TC-13, TC-15

---

## 1. Three-Layer Token Architecture & Tailwind v4 `@theme inline`

- **`frontend/src/styles/brew.css`** นิยาม `:root` tokens (`--brew-*`) เพียงแหล่งเดียว และจัดชั้น Cascade เป็น `@layer base` + `@layer components` ส่วน `:focus-visible` อยู่นอก `@layer` เพื่อรับประกันความคมชัดของโฟกัสเหนือทั้ง component และ utility
- **`frontend/src/styles/index.css`** ใช้ `@theme inline` เชื่อม `--color-*`, `--font-*`, `--radius-*` เข้ากับ `var(--brew-*)` โดยไม่คัดลอกค่าสีซ้ำ ทำให้ทั้งคลาส `.brew-*` และ Tailwind utilities (`bg-background`, `bg-surface`, `text-primary`, `text-foreground`, `text-muted`, `border-border`, `text-error` ฯลฯ) ใช้ Design Token เดียวกันครบทั้งหน้าลูกค้า พนักงาน และผู้ดูแล

### 1.1 Color & Focus Tokens

| กลุ่ม | `--brew-*` Token | Tailwind Unified Token | ค่าสีจริง | การใช้งาน |
|---|---|---|---|---|
| **Primary** | `--brew-primary` | `--color-primary` | `#3E2723` | ปุ่ม CTA หลัก, Header active, Footer |
| **Background** | `--brew-bg` | `--color-background` | `#F8F4ED` | พื้นหลังหน้าเว็บหลัก (Warm cream) |
| **Surface** | `--brew-surface` | `--color-surface` | `#FFFFFF` | การ์ดสินค้า, ฟอร์ม, Modal, Summary, ตาราง |
| **Accent** | `--brew-accent` | `--color-accent` | `#65734B` | Action รอง, Highlight, Count pill |
| **Text** | `--brew-text` | `--color-foreground` | `#241C18` | ข้อความเนื้อหาหลัก |
| **Muted text** | `--brew-text-muted` | `--color-muted` | `#6B625B` | คำอธิบายสั้น, metadata, placeholder |
| **Border (Structural)** | `--brew-border` | `--color-border` | `#DED6CC` | เส้นแบ่ง, ขอบการ์ด, เส้นคั่นตาราง |
| **Border (Control)** | `--brew-border-control` | `--color-border-control` | `#857A70` | ขอบ input, select, secondary button, chip, stepper (ผ่าน SC 1.4.11 ≥ 3.0:1) |
| **Focus (Light)** | `--brew-focus` | — | `#525E3C` | Outline 3px `:focus-visible` บนพื้นสว่าง (`#FFFFFF`, `#F8F4ED`, `#EFE8DC`) |
| **Focus (Dark)** | `--brew-focus-on-dark` | — | `#F8F4ED` | Outline 3px `:focus-visible` บนพื้นเข้ม (`.brew-footer`, `.proto-bar`) |
| **Success** | `--brew-success` | `--color-success` | `#166534` | พร้อมขาย / ชำระเงินแล้ว / เสร็จสิ้น (`#ECFDF5`) |
| **Warning** | `--brew-warning` | `--color-warning` | `#92400E` | รอชำระ / สต็อกใกล้หมด (`#FFFBEB`) |
| **Error / Hover** | `--brew-error` / `--brew-error-hover` | `--color-error` | `#B91C1C` / `#991B1B` | Error / หมด / ยกเลิก / ปุ่มลบ (`#FEF2F2`) |

### 1.2 WCAG 2.2 AA Contrast Matrix (ตรวจคำนวณอัตโนมัติใน `verify.mjs`)

| คู่สี (Foreground / Background) | อัตราส่วนจริง | เกณฑ์ขั้นต่ำ | ใช้กับ |
|---|---|---|---|
| `#241C18` บน `#F8F4ED` | `15.27:1` | ≥ 4.5:1 (AA Text) | ข้อความหลักบนพื้นหลังหน้า |
| `#241C18` บน `#FFFFFF` | `16.75:1` | ≥ 4.5:1 (AA Text) | ข้อความในการ์ด / รายละเอียด / ตาราง / Modal |
| `#241C18` บน `#EFE8DC` | `13.75:1` | ≥ 4.5:1 (AA Text) | หัวตาราง (`.brew-table th`) และ Badge neutral |
| `#6B625B` บน `#FFFFFF` | `5.96:1` | ≥ 4.5:1 (AA Text) | คำอธิบายสินค้าและ metadata |
| `#6B625B` บน `#F8F4ED` | `5.44:1` | ≥ 4.5:1 (AA Text) | Subtitle / Breadcrumb / Inactive Timeline |
| `#6B625B` บน `#EFE8DC` | `4.89:1` | ≥ 4.5:1 (AA Text) | ข้อความรองในคอลัมน์ Kanban |
| `#525E3C` บน `#FFFFFF` | `6.94:1` | ≥ 4.5:1 (AA Text) | Hero eyebrow text |
| `#FFFFFF` บน `#3E2723` | `13.82:1` | ≥ 4.5:1 (AA Text) | ปุ่ม Primary, Option selected, Footer |
| `#FFFFFF` บน `#65734B` | `5.11:1` | ≥ 4.5:1 (AA Text) | ปุ่ม Accent, Count pill |
| `#FFFFFF` บน `#B91C1C` / `#991B1B` | `6.47:1` / `8.31:1` | ≥ 4.5:1 (AA Text) | ปุ่ม Danger (Default / Hover) |
| `#B91C1C` บน `#FFFFFF` / `#FEF2F2` | `6.47:1` / `5.91:1` | ≥ 4.5:1 (AA Text) | ปุ่มลบ Ghost Danger, Badge หมด, Validation error |
| `#166534` บน `#ECFDF5` / `#FFFFFF` | `6.77:1` / `7.13:1` | ≥ 4.5:1 (AA Text) | Badge พร้อมสั่ง / Timeline Done / Net Sales |
| `#92400E` บน `#FFFBEB` | `6.84:1` | ≥ 4.5:1 (AA Text) | Badge/Alert Warning / Low-stock |
| `#E7DDD3` / `#F8F4ED` บน `#3E2723` | `10.32:1` / `12.61:1` | ≥ 4.5:1 (AA Text) | ข้อความรองและลิงก์ใน Footer |
| `#857A70` บน `#FFFFFF` / `#F8F4ED` | `4.19:1` / `3.82:1` | ≥ 3.0:1 (SC 1.4.11) | ขอบ `.brew-input`, `.brew-btn--secondary`, `.brew-chip`, `.brew-stepper` |
| `#525E3C` บน `#FFFFFF` / `#F8F4ED` / `#EFE8DC` | `6.94` / `6.33` / `5.70:1` | ≥ 3.0:1 (SC 2.4.11) | Focus ring บนพื้นผิวสว่างทั้งหมด |
| `#F8F4ED` บน `#3E2723` / `#241C18` | `12.61:1` / `15.27:1` | ≥ 3.0:1 (SC 2.4.11) | Focus ring บน Footer และแถบเข้ม |

---

## 2. ความสอดคล้องของ Design Tokens แยกตามบทบาท (Customer / Staff / Admin / Owner)

| บทบาท | หน้าจอหลัก | Tokens & Component Classes ที่ใช้ร่วมกัน |
|---|---|---|
| **Customer** | Home, Menu, Product Detail, Cart, Checkout, Order Tracking, Login/Register, Account | `--brew-bg`, `--brew-surface`, `--brew-primary`, `--brew-border-control`, `.brew-hero`, `.brew-catalog-grid`, `.brew-product-card`, `.brew-detail-layout`, `.brew-chips`, `.brew-btn`, `.brew-badge`, `.brew-alert`, `.brew-bottom-nav` |
| **Staff (Barista)** | Barista Order Queue (`/staff`) | `--brew-bg`, `--brew-surface`, `--brew-border`, `--brew-primary`, `.brew-section-title`, `.brew-meta`, `.brew-badge`, `.brew-btn--primary/secondary`, `.brew-alert--error`, `.brew-state-box`, `.brew-kanban` |
| **Admin** | Products & Inventory (`/admin`) | `--brew-surface`, `--brew-bg`, `--brew-border`, `--brew-border-control`, `--brew-accent`, `--brew-warning`, `--brew-success`, `.brew-chips` (tablist), `.brew-input` (`min-width: 0`), `.brew-badge`, `.brew-table-wrap` / `table` |
| **Owner** | Sales Report & Audit Logs (`/owner`) | `--brew-surface`, `--brew-border`, `--brew-primary`, `--brew-success`, `--brew-text-muted`, `.brew-input` (date), `.brew-btn--primary`, `.brew-kpi-grid`, `.brew-table-wrap` / `table` |

---

## 3. Typography, Spacing, Radius & Grid

- **Fonts:** `--font-sans` (`Noto Sans Thai`, `Inter`, system-ui, sans-serif), `--font-display` (`Playfair Display`, Georgia, serif — Latin Hero)
- **Scale:** Body `16px`, Metadata `14px`, Badge/Trace `12px`, Hero `clamp(2rem, 4vw + 1rem, 4rem)` (`32px` mobile → `64px` desktop)
- **Spacing Scale:** `4, 8, 12, 16, 24, 32, 48, 64 px`
- **Radius:** `8px` (`--radius-sm`), `12px` (`--radius-md`), `16px` (`--radius-lg`), `24px` (`--radius-xl`)
- **Container & Grid:** Max `1280px`; Mobile (`360px+`) 4 columns, Tablet (`768px+`) 8 columns, Desktop (`1024px+`) 12 columns

---

## 4. Component States Matrix (Full MVP)

| Component | Classes ใน `brew.css` | States ที่รองรับ | A11y & Responsive Guarantees |
|---|---|---|---|
| **Button** | `.brew-btn`, `--primary`, `--secondary`, `--accent`, `--ghost`, `--ghost-danger`, `--danger` | Default, Hover, Active, Focus-visible, Disabled, Loading | `min-height: 44px`, `min-width: 44px`, `max-width: 100%`, อยู่ใน `@layer components` เพื่อให้ utility เสริมทำงานได้ |
| **ProductCard** | `.brew-product-card`, `--unavailable`, `.brew-product-media`, `.brew-product-footer` | Available, Unavailable, Hover, Focus | `aspect-ratio: 4/3`, Badge ห่อคำได้ในคอลัมน์ 360px ไม่ล้น, ปุ่มเต็มความกว้างบนมือถือ |
| **Form Controls** | `.brew-input`, `.brew-password-toggle`, `.brew-chip`, `.brew-option-pill` | Default, Hover, Focus-visible, Invalid (`aria-invalid`), Selected | `min-width: 0; max-width: 100%` กัน `<select>`/`<input type="date">` ล้นกริด 2 คอลัมน์บน 360px, ขอบ `--brew-border-control` ≥ 3:1, toggle ≥ 44×44px |
| **QuantityStepper** | `.brew-stepper`, `.brew-stepper-btn`, `.brew-stepper-val` | Min=1 disabled minus, Increment/Decrement | `aria-label` ชัดเจนต่อสินค้า, ≥ 44×44px ต่อปุ่ม |
| **Header & Footer** | `.brew-header`, `.brew-nav`, `.brew-bottom-nav`, `.brew-footer` | Desktop top nav (wrap-safe), Mobile bottom nav | Nav wrap-safe เมื่อมีหลายบทบาท (Staff/Admin/Owner), Footer เว้นระยะล่างพ้น Bottom Nav บนมือถือ, Focus บนพื้นเข้ม ≥ 12:1 |
| **OrderTimeline** | `.brew-timeline`, `.brew-timeline-step`, `--done`, `--current`, `--cancelled` | Pending, Confirmed, Preparing, Ready, Completed, Cancelled | ใช้ `<ol>` ลำดับขั้นตอน + ข้อความ/สัญลักษณ์ไม่พึ่งสี |
| **Staff / Admin / Owner** | `.brew-portal`, `.brew-sidebar`, `.brew-kanban`, `.brew-kpi-grid`, `.brew-table-wrap` | Mobile drawer toggle, Kanban columns, Low-stock flag, Read-only audit | `min-width: 0` + `overflow-wrap: break-word`, `.brew-table-wrap` โฟกัสและเลื่อนด้วยคีย์บอร์ดได้ (`tabindex="0"`) |
| **ConfirmationDialog** | `.brew-modal-backdrop`, `.brew-modal` | Open, Closed (`hidden`), Confirming | `role="dialog"`, `aria-modal="true"`, Escape & Focus Trap, คืน focus เมื่อปิด |
