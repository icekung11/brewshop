# BrewSpace — แผนงาน UI/UX Designer

> เอกสารแผนงานสำหรับบทบาท **UI/UX Designer** (จัดทำก่อนสร้างไฟล์งานจริงรอบที่ 1)  
> อ้างอิงแผนหลัก: [BrewSpace-Project-Plan.md](../../BrewSpace-Project-Plan.md) หมวด 1–7, 11–16 และเอกสารจุดรับสินค้า [BrewSpace-Solution-Engineer-Plan.md](../../BrewSpace-Solution-Engineer-Plan.md)

---

## 1. ภาพรวมบทบาทและขอบเขตงาน

รับผิดชอบการออกแบบระบบภาพ (Visual Design System), Design Tokens, User Flows, Responsive Screen States, Accessibility (WCAG 2.2 AA) และ CSS กลางสำหรับระบบเว็บ BrewSpace ภายใต้ทิศทาง **Modern Specialty Coffee / Warm Minimalism**

### 1.1 รายการไฟล์ที่เสนอ (และขอบเขตการแก้ไข)

| ไฟล์ | สถานะ | หน้าที่ |
|---|---|---|
| `docs/plans/ui-ux-designer.md` | เสนอ / จัดทำลำดับแรก | แผนงาน ข้อกำหนด ข้อเสนอ และเกณฑ์ตรวจรับของ UI/UX Designer |
| `frontend/src/styles/brew.css` | มอบหมายตามสัญญารอบ 1 | Design tokens (CSS Custom Properties), typography, layout grid, component styles, states และ a11y utilities ให้ Frontend import ใช้งาน |
| `docs/ui/README.md` | มอบหมายใน `docs/ui/` | คู่มือ UX Flows, Screen States, Contract Mapping, A11y Checklist และแนวทางเชื่อมสำหรับ Frontend |
| `docs/ui/design-tokens.md` | มอบหมายใน `docs/ui/` | ตาราง Three-layer Design Tokens, Contrast Verification (WCAG 2.2 AA) และ Component Specs |
| `docs/ui/prototype/index.html` | มอบหมายใน `docs/ui/` | Interactive Responsive Prototype รอบที่ 1 (หน้าหลัก/เมนู + รายละเอียดสินค้า + State Switcher) ใช้ `brew.css` จริง |
| `docs/ui/prototype/app.js` | มอบหมายใน `docs/ui/` | Logic ของ Prototype สำหรับจำลองสัญญาร่วม `/api/v1/products`, hash routing `#/menu/:id`, state testing และโหมดเชื่อม API ท้องถิ่น |
| `docs/ui/prototype/verify.mjs` | เสนอเสริมสำหรับทดสอบในเครื่อง | สคริปต์ `node --test` ตรวจสอบ contrast, CSS tokens, HTML landmarks/a11y และความสอดคล้องกับสัญญาร่วม |

> **ข้อจำกัดความรับผิดชอบ:** UI/UX Designer ไม่แก้ไขไฟล์ใน `backend/`, `frontend/src/*.tsx`, `tests/api/` หรือ `docs/database/`, `docs/review/` เพื่อไม่ทับงานของบทบาทอื่น

---

## 2. การแยก "ข้อกำหนดจริง" ออกจาก "ข้อเสนอของ UI/UX"

### 2.1 ข้อกำหนดจริง (Confirmed Requirements & Shared Contract)

1. **แบรนด์และทิศทางภาพ (`BrewSpace-Project-Plan.md` §12.1–12.2):**
   - สไตล์ Modern Specialty Coffee / Warm Minimalism อบอุ่น พรีเมียม เรียบง่าย ใช้สีและฟอนต์ตามตาราง §12.2:
     - Primary `#3E2723`, Background `#F8F4ED`, Surface `#FFFFFF`, Accent `#65734B`
     - Text `#241C18`, Muted text `#6B625B`, Border `#DED6CC`
     - Success `#166534`, Warning `#92400E`, Error `#B91C1C`
     - Font: `Noto Sans Thai` + `Inter` (เนื้อหา), `Playfair Display` (Latin-only Hero headline)
     - Radius: `8 / 12 / 16 / 24 px`, Spacing: `4, 8, 12, 16, 24, 32, 48, 64 px`, Container max `1280px`
     - Grid: Desktop 12 columns, Tablet 8 columns, Mobile 4 columns
     - Typography: Body `16px`, Metadata `14px`, Hero `48–64px` (Desktop) / `32–40px` (Mobile)
     - Touch target `>= 44px`, สถานะต้องไม่ใช้สีอย่างเดียว (ต้องมีข้อความ/ไอคอนร่วมด้วย)
2. **สัญญาร่วม API รอบที่ 1:**
   - `GET /api/v1/products?page=0&size=20` → `{ content: [{ id, name, description, price, available }], page, size, totalElements }`
   - `GET /api/v1/products/{id}` → สินค้าหนึ่งชิ้น (`id`: UUID, `name`: string, `description`: string, `price`: number บาท, `available`: boolean)
   - Error 404 (และมาตรฐาน Error): `{ code, message, fieldErrors, traceId }`
   - Proxy ใน Frontend: `localhost:8080`
3. **ข้อจำกัดและบริบท (`§1.1`, `NFR-031`, `BrewSpace-Solution-Engineer-Plan.md`):**
   - ร้านเดียว สกุลเงิน THB (`฿`) เขตเวลา `Asia/Bangkok`, ภาษาไทยเป็นหลัก
   - ข้อมูลจุดรับสินค้า/ที่อยู่ยังเป็นข้อความสมมติในเดโมจนกว่าเจ้าของร้านจะยืนยัน (D1)

### 2.2 ข้อเสนอของ UI/UX (Proposals — ยังไม่ได้ล็อกเป็นสัญญา API/DB)

| หัวข้อที่เสนอ | เหตุผล | สถานะ |
|---|---|---|
| ใช้ CSS class namespace `.brew-*` ควบคู่ CSS Variables `--brew-*` ใน `brew.css` | ไม่ชนกับ Tailwind Preflight/Utilities และให้ทั้ง React และ Prototype ใช้สไตล์เดียวกันได้ทันที | ข้อเสนอให้ Frontend/Reviewer ตรวจรับ |
| ใช้ Inline SVG Specialty Coffee Art แทนรูปถ่ายภายนอกใน Prototype รอบ 1 | สัญญา `products` รอบ 1 ยังไม่มีฟิลด์ `imageUrl` และหลีกเลี่ยงลิขสิทธิ์/ลิงก์ภาพเสียในเครื่อง | ข้อเสนอ (รอ API รอบ 2 เพิ่ม `imageUrl`) |
| คงส่วน Customization (Size/Sweetness/Milk) เป็นตัวอย่าง Preview ใน `docs/ui/` แบบ Read-only/Disabled พร้อมป้ายกำกับชัดเจน | เพื่อแสดงแนวทางหน้า Product Detail ตาม §12.4 โดยไม่หลอกผู้ใช้ว่าสั่งซื้อหรือส่งค่าเข้า Backend ได้จริงในรอบที่ 1 | ข้อเสนอแยกชัดเจนจากฟิลด์จริงรอบ 1 |
| ไม่ใส่ `@import url('https://fonts.googleapis.com/...')` ใน `brew.css` แต่ใช้ fallback stack และให้ HTML โหลดแบบ non-blocking | ป้องกันการบล็อก render ใน environment ทดสอบแบบออฟไลน์หรือ CI ที่ไม่ต่ออินเทอร์เน็ต | ข้อเสนอเพื่อ NFR-003 |
| เพิ่ม State Switcher bar เฉพาะใน Prototype (`docs/ui/prototype/`) | ช่วยให้ทีมและ QA ตรวจดู Loading/Empty/Error/404/Unavailable ได้ครบโดยไม่ต้องรอ server ล่มจริง | เฉพาะ Prototype เท่านั้น |

---

## 3. ขอบเขต MVP และความเชื่อมโยง BR / SRA / FR / NFR / TC

### 3.1 ขอบเขตรอบที่ 1 (Current Sprint — Catalog & Product Detail End-to-End)
- **Customer Flow รอบที่ 1:** เปิดหน้าแรก/เมนู (`/menu`) → ดูรายการสินค้าจาก `GET /api/v1/products?page=0&size=20` → เปลี่ยนหน้า (Pagination) หรือค้นหาในหน้า (Client-side preview / query param พร้อมรองรับ FR-010) → คลิกดูรายละเอียดสินค้า (`/menu/:id`) จาก `GET /api/v1/products/{id}` → กลับหน้าเมนู
- **Async & Edge States ครบทุกหน้าจอ:**
  1. `Loading`: Skeleton cards / Skeleton detail layout (ป้องกัน CLS)
  2. `Empty`: ไม่มีรายการสินค้า พร้อมข้อความแนะนำและปุ่มรีเฟรช/ล้างตัวกรอง
  3. `Error (5xx / Network)`: แจ้งสาเหตุและวิธีแก้ไข พร้อมปุ่มลองใหม่ (`NFR-032`)
  4. `404 Not Found`: แสดงข้อความไม่พบเมนู, รหัสอ้างอิง (`code`, `traceId` ในรายละเอียดเพิ่มเติมสำหรับแจ้งทีม) และปุ่ม "กลับไปหน้าเมนู"
  5. `Unavailable`: สินค้าที่ `available === false` แสดง Badge "สินค้าหมดชั่วคราว" (ข้อความ + ไอคอน) ลดความเข้มภาพอย่างเหมาะสมแต่ยังคง Contrast ผ่านเกณฑ์

### 3.2 ขอบเขต MVP ทั้งหมด (หลังรอบที่ 1) และ Phase 2/3
- **MVP ต่อจากรอบ 1:** Cart & Customization (`FR-014..024`), Checkout & Mock Payment (`FR-025..037`), Order Tracking (`FR-028..032`), Auth/Account (`FR-001..008`), Barista Queue / Admin / Owner Dashboards (`§12.3–12.4`)
- **Phase 2/3 (ไม่ทำใน MVP):** Loyalty/Points (`FR-049..052`), Coupons (`FR-023, FR-053..056`), Bilingual EN (`NFR-031`), Real Payment Gateway (`FR-034`), Delivery/Multi-branch (`§1.1`)

### 3.3 Requirements Traceability สำหรับ UI/UX

| หมวด | รหัสที่อ้างอิง | การนำไปใช้ในงาน UI/UX |
|---|---|---|
| **BR** | `BR-001`, `BR-002`, `BR-003`, `BR-009` | ออกแบบ UX ที่สั่งดูเมนู-เลือกดูรายละเอียดได้เร็ว ลดความสับสนเรื่องราคาและสถานะพร้อมขาย |
| **SRA** | `SRA-002`, `SRA-003` | รองรับลูกค้าดูเมนู ราคา และเตรียมโครงสร้างตัวเลือกเครื่องดื่ม |
| **FR** | `FR-009` (M), `FR-010` (M), `FR-011` (M), `FR-017` (M) | แสดงเมนู, ช่องค้นหา (พร้อมใช้เมื่อ API รองรับ `q`), Category chips (เตรียมพื้นที่), สถานะความพร้อมขาย `available` |
| **NFR** | `NFR-003` (LCP ≤ 2.5s), `NFR-004` (Pagination), `NFR-029` (Responsive 360–1440px), `NFR-030` (Cross-browser), `NFR-031` (ภาษาไทยหลัก), `NFR-032` (Error บอกวิธีแก้), `NFR-033` (WCAG 2.2 AA), `NFR-034` (Mobile journey) | CSS tokens, Skeleton แทน spinner ยาว, pagination UI, 4/8/12 col grid, skip link, `:focus-visible`, touch target ≥44px, contrast ≥4.5:1 |
| **TC** | `TC-13` (Mobile 360px no overflow), `TC-15` (Keyboard-only navigation) | ทดสอบเลย์เอาต์ความกว้าง 360px และลำดับ Tab / Enter / Escape |

---

## 4. ลำดับงาน (Execution Sequence)

1. **ขั้นที่ 1:** จัดทำแผนงาน `docs/plans/ui-ux-designer.md` (ไฟล์นี้) เพื่อล็อกขอบเขตและตัวแปรออกแบบ
2. **ขั้นที่ 2:** พัฒนา `frontend/src/styles/brew.css` ให้ครบ Design Tokens, Typography, Grid, Buttons, Cards, Badges, Pagination, Skeleton/Empty/Error States และ Focus/A11y Utilities
3. **ขั้นที่ 3:** เขียนเอกสารสเปกและ Token Reference ใน `docs/ui/design-tokens.md` และ `docs/ui/README.md` (รวม User Flow และ Contract Mapping สำหรับ Frontend)
4. **ขั้นที่ 4:** สร้าง Responsive Interactive Prototype ใน `docs/ui/prototype/index.html` และ `docs/ui/prototype/app.js` ที่เชื่อม `brew.css` จริงและรองรับรอบ 1 ครบวงจร (Menu + Detail + Live/Mock toggle + State Switcher)
5. **ขั้นที่ 5:** รันการตรวจสอบในเครื่องด้วย `node --test docs/ui/prototype/verify.mjs` เพื่อตรวจ WCAG Contrast, CSS custom properties, ความปลอดภัยจาก overflow, semantic landmarks และความสอดคล้องของ schema

---

## 5. สิ่งที่ต้องรับและส่งให้ทีม (Dependencies & Handoffs)

| คู่ประสานงาน | UI/UX รับอะไรจากทีม | UI/UX ส่งอะไรให้ทีม |
|---|---|---|
| **Frontend Developer** | โครงสร้าง React/Vite และชื่อ component/props ที่ใช้งานจริง, รายงานปัญหา CSS/Tailwind conflict | `frontend/src/styles/brew.css` (ให้ import ตรง), `docs/ui/README.md`, `docs/ui/design-tokens.md`, และ `docs/ui/prototype/` เป็น reference เชิงภาพและ states |
| **Backend Architect** | สัญญา JSON `GET /api/v1/products`, `GET /api/v1/products/{id}` และรูปแบบ Error `{code, message, fieldErrors, traceId}` | ข้อเสนอแนะฟิลด์ที่จำเป็นในรอบถัดไป (`imageUrl`, `category`, `options`) และรูปแบบข้อความ Error ที่เป็นมิตรกับผู้ใช้ |
| **Database Optimizer** | ขนาดความยาวของ `name`, `description`, `price numeric(10,2)` เพื่อกำหนด line-clamp และความกว้างการ์ด | ข้อกำหนดกรณีข้อมูลยาว/สั้น หรือ `description` เป็นค่าว่าง/null |
| **API Tester** | กรณี Error codes (400/404/500) และ edge cases ของข้อมูลสินค้า | ตัวอย่างหน้าจอ Expected States (Empty, 404, Unavailable) เพื่อนำไปอ้างอิงในการตรวจ UI/E2E ต่อไป |
| **Code Reviewer** | ผลการตรวจความสอดคล้องของโค้ด CSS, Accessibility และ Contract | เกณฑ์ตรวจสอบ Visual Tokens, Contrast Matrix และไฟล์ verification script ใน `docs/ui/` |
| **Solution Engineer** | ข้อกำหนดข้อความร้าน/จุดรับสินค้า (`D1`) และแนวทางซ่อนแผนที่เมื่อไม่มีพิกัด | ตำแหน่งแสดงข้อความร้าน/ASAP ใน Home/Footer ให้ตรงกันโดยไม่แสดงข้อมูลที่ยังไม่ยืนยันเป็นของจริง |

---

## 6. เกณฑ์ทดสอบและตรวจรับ (Acceptance Checks)

1. **Design Tokens & Brand Fidelity:** ค่าสีหลัก พื้นหลัง พื้นผิว สีเน้น ตัวอักษร เส้นขอบ สถานะ ฟอนต์ ความมน และระยะห่างใน `frontend/src/styles/brew.css` ตรงกับ `BrewSpace-Project-Plan.md` §12.2 ทุกค่า
2. **Contrast Ratio (WCAG 2.2 AA):** ข้อความปกติบนพื้นผิวหลัก/พื้นหลัง/ปุ่ม/Badge มี Contrast Ratio ≥ `4.5:1` และข้อความขนาดใหญ่ ≥ `3.0:1`
3. **Responsive Layout (NFR-029, TC-13):** Prototype แสดงผลได้ถูกต้องที่ `360px` (Mobile 4-col / 1–2 col cards), `768px` (Tablet 8-col), และ `1280px–1440px` (Desktop 12-col, max-width 1280px) โดยไม่มี Horizontal Overflow (`scrollWidth <= clientWidth`)
4. **Touch Targets & Keyboard Accessibility (NFR-033, TC-15):** ปุ่ม ลิงก์ และตัวควบคุมหลักมีขนาดสัมผัส ≥ `44×44px`, มี Skip Link, Landmarks (`header`, `nav`, `main`, `footer`), visible `:focus-visible`, และสถานะมีข้อความ+ไอคอนไม่ใช้สีอย่างเดียว
5. **Round 1 Contract Compatibility:** Prototype อ่านและแสดงผลโครงสร้าง `{content:[{id,name,description,price,available}],page,size,totalElements}` และ 404 `{code,message,fieldErrors,traceId}` ได้ครบทุก state (Normal, Loading, Empty, Error, 404, Unavailable)
6. **Non-Blocking CSS:** `frontend/src/styles/brew.css` ไม่มี syntax error, ไม่ใช้ `@apply` ที่บังคับพึ่ง build step เฉพาะ, และไม่ทำลาย Tailwind Preflight เมื่อ Frontend import ไปใช้งาน

---

## 7. ประเด็นที่ต้องตัดสินใจ (Open Questions)

1. **รูปภาพสินค้า (`imageUrl`) ในรอบถัดไป:** API รอบ 1 ยังไม่มี `imageUrl` — ทีมตกลงใช้ภาพประกอบ SVG/placeholder ฝั่ง Frontend ไปก่อน หรือจะเพิ่ม `image_url` ใน `V2` migration และปรับ `aspect-ratio: 4/3` รองรับ WebP/AVIF ในรอบหน้า?
2. **Search และ Category Filter (`FR-010`, `FR-011`):** รอบ 1 API รองรับเพียง `page` และ `size` — ควรซ่อนแถบหมวดหมู่ไว้ก่อน หรือแสดงช่องค้นหาแบบ client-side เฉพาะหน้าปัจจุบันโดยแจ้งขอบเขตให้ชัดจนกว่า Backend จะเพิ่ม query parameter `q` / `categoryId`?
3. **การแสดงผลตัวเลือกเครื่องดื่ม (`FR-014..016`):** ในหน้า Product Detail รอบ 1 ยังไม่มี endpoint สำหรับตัวเลือก/ตะกร้า — Frontend ควรแสดงเฉพาะข้อมูลสินค้า + Badge ความพร้อมขาย หรือแสดงปุ่ม "สั่งซื้อเร็วๆ นี้ (MVP รอบถัดไป)"?
4. **การโหลดฟอนต์ `Noto Sans Thai`, `Inter`, `Playfair Display`:** ใน production/dev จะโหลดผ่าน Google Fonts `<link>` หรือ self-host WOFF2 ใน `frontend/public/fonts/` เพื่อให้ผ่าน `NFR-003` (LCP ≤ 2.5s) และทำงานออฟไลน์ในระบบปิดได้?
5. **ข้อความชื่อร้าน/เวลาเปิด-ปิด (อ้างอิง D1 จาก SE Plan):** เจ้าของร้านจะยืนยันข้อความจริงเมื่อใด เพื่อปลดป้ายกำกับ "ข้อมูลตัวอย่างสำหรับเดโม" ออกจากส่วน Footer/Store Info?
