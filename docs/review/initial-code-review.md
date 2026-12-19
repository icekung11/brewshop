# รายงานการตรวจโค้ดและสถานะพื้นที่งานเบื้องต้น (Initial Code Review)

| รายการ | รายละเอียด |
|---|---|
| ผู้ตรวจ | Code Reviewer |
| วันที่ตรวจ | 16 ธันวาคม 2026 (อัปเดตผลตรวจรอบล่าสุดหลังรับงานครบทุกบทบาทและ Flyway V2–V4) |
| ขอบเขตที่ตรวจ | พื้นที่งาน `D:\Agent desktop\Brewshop` แบบ read-only (ไม่แก้ไฟล์ของบทบาทอื่น) |
| เอกสารอ้างอิง | [BrewSpace-Project-Plan.md](../../BrewSpace-Project-Plan.md) และสัญญาร่วมรอบแรก |
| สถานะภาพรวม | **Static Pass / Frontend Test Fail (1/10) / Live Backend Unverified** — ไฟล์ส่งมอบครบทุกบทบาทแล้ว รวมทั้ง `CatalogTest.java`, `openapi.yaml`, `frontend/dist/`, และ Flyway `V1`–`V4` แต่พบ Vitest ล้มเหลว 1 กรณีและยังไม่สามารถรัน `mvn`/`psql`/live server `localhost:8080` ในเครื่องนี้ได้ |

---

## 1. สิ่งที่ตรวจพบจริงในพื้นที่งาน ณ เวลาตรวจล่าสุด

- **Backend Architect**: [backend/pom.xml](../../backend/pom.xml), [openapi.yaml](../../backend/openapi.yaml), [backend/README.md](../../backend/README.md), [BrewSpaceApplication.java](../../backend/src/main/java/com/brewspace/BrewSpaceApplication.java), package `com.brewspace.product` (6 ไฟล์), และ [CatalogTest.java](../../backend/src/test/java/com/brewspace/CatalogTest.java) (88 บรรทัด)
- **Database Optimizer**: [V1__catalog.sql](../../backend/src/main/resources/db/migration/V1__catalog.sql), [V2__store.sql](../../backend/src/main/resources/db/migration/V2__store.sql), [V3__inventory.sql](../../backend/src/main/resources/db/migration/V3__inventory.sql), [V4__membership_and_audit.sql](../../backend/src/main/resources/db/migration/V4__membership_and_audit.sql), [check.sql](../database/check.sql), `compose.yaml`, `docs/database/README.md`
- **Frontend Developer**: [frontend/](../../frontend/package.json), [vite.config.ts](../../frontend/vite.config.ts), [frontend/dist/](../../frontend/dist/index.html), pages/components/API client, และชุดทดสอบ Vitest 3 ไฟล์ (`10 tests`)
- **UI/UX Designer**: [brew.css](../../frontend/src/styles/brew.css), [design-tokens.md](../ui/design-tokens.md), [prototype/verify.mjs](../ui/prototype/verify.mjs)
- **API Tester**: [tests/api/catalog.test.mjs](../../tests/api/catalog.test.mjs), [tests/api/README.md](../../tests/api/README.md)
- **Preview & Prototypes**: [tools/catalog-preview/server.mjs](../../tools/catalog-preview/server.mjs), [server.test.mjs](../../tools/catalog-preview/server.test.mjs), [prototypes/pickup/](../../prototypes/pickup/Pickup.java)

---

## 2. ผลการตรวจไฟล์และผลการทดสอบจริง (Confirmed Findings)

### [High] CR-001: Frontend Vitest ล้มเหลว 1/10 กรณี เพราะ `Layout.tsx` แสดงข้อความแจ้งเตือนซ้ำกัน 2 จุด
- **ตำแหน่งที่พบ**:
  - [Layout.tsx](../../frontend/src/app/Layout.tsx#L36-L39) (บรรทัด 36–39 ตั้งทั้ง `noticeText` ใน banner `role="status"` และ `srAnnouncement` ใน `aria-live="polite"`)
  - [ProductDetailPage.test.tsx](../../frontend/src/test/ProductDetailPage.test.tsx#L53-L55) (บรรทัด 53–55: `await screen.findByText(/POST \/api\/v1\/cart\/items/)`)
- **เงื่อนไขที่ทำให้เกิดปัญหา**: เมื่อคลิกปุ่ม `"เพิ่มลงตะกร้า (รอบ MVP ถัดไป)"` ใน [ProductDetailPage.tsx](../../frontend/src/pages/ProductDetailPage.tsx), `Layout` render ข้อความ `"ปุ่มเพิ่มลงตะกร้าจะเชื่อมต่อกับ POST /api/v1/cart/items ใน MVP รอบถัดไป"` ทั้งใน `<div aria-live="polite" class="brew-sr-only">` และใน `<span>` ของ alert banner ส่งผลให้ Testing Library `findByText` โยน error `Found multiple elements`
- **ผลกระทบ**: `npm test` ใน `frontend/` ล้มเหลว (`9 passed, 1 failed`) ทำให้ build/test gate ของ Frontend ไม่ผ่านในสภาพปัจจุบัน
- **แนวทางแก้ไขที่เสนอ**:
  - **ด้าน UI/Accessibility**: หาก banner มี `role="status"` (ซึ่งเป็น `aria-live="polite"` โดยปริยายอยู่แล้ว) ไม่ควรซ้ำข้อความเดียวกันใน `.brew-sr-only` เพื่อไม่ให้ screen reader อ่านซ้ำสองรอบ หรือคงไว้จุดเดียวและปรับ query ใน `ProductDetailPage.test.tsx` ให้เจาะจง element (เช่น `within(screen.getByRole('status')).getByText(...)`)

### [Medium] CR-002: ความต่างของรูปแบบ `fieldErrors` ระหว่าง Backend (`{}`) กับ Preview Stub (`[]`)
- **ตำแหน่งที่พบ**:
  - [ApiErrors.java](../../backend/src/main/java/com/brewspace/product/ApiErrors.java#L11-L29), [openapi.yaml](../../backend/openapi.yaml#L78-L80), [CatalogTest.java](../../backend/src/test/java/com/brewspace/CatalogTest.java#L80) — ใช้ JSON Object (`Map<String, String>`)
  - [tools/catalog-preview/server.mjs](../../tools/catalog-preview/server.mjs#L21) — ใช้ JSON Array (`[]`)
  - [frontend/src/lib/api/types.ts](../../frontend/src/lib/api/types.ts#L24) — รองรับทั้ง `FieldError[] | Record<string, string> | null`
- **เงื่อนไขที่ทำให้เกิดปัญหา**: ไม่มีเอกสารสัญญากลางระดับ repo ระบุชัดว่า `fieldErrors` ต้องเป็น object หรือ array
- **ผลกระทบ**: เครื่องมือหรือ test ที่สมมติรูปแบบเดียวอาจ fail ข้ามระบบ (ใน [check-contract.mjs](./check-contract.mjs) ปรับให้ยอมรับทั้ง array และ `Record<string, string>` แล้ว)
- **แนวทางแก้ไขที่เสนอ**: ปรับ `tools/catalog-preview/server.mjs` ให้คืน `{}` ตาม `backend/openapi.yaml` หรือตกลงเป็น `Map<String, String>` / `FieldError[]` อย่างใดอย่างหนึ่งทั้งโปรเจกต์

### [Medium] CR-003: `SecurityFilterChain` บล็อก `/error` ทำให้ route/error ที่ไม่ถูกจับใน `ApiErrors` คืน `403`
- **ตำแหน่งที่พบ**: [BrewSpaceApplication.java](../../backend/src/main/java/com/brewspace/BrewSpaceApplication.java#L18-L22)
- **เงื่อนไขที่ทำให้เกิดปัญหา**: `.requestMatchers(HttpMethod.GET, "/api/v1/products", "/api/v1/products/*").permitAll().anyRequest().denyAll()` ไม่รวม `/error` และ `ApiErrors` ยังไม่ handle `NoResourceFoundException`
- **ผลกระทบ**: หากเกิด exception ที่ไม่ผ่าน `ApiErrors` แล้ว forward ไป `/error` หรือเรียก path ที่ไม่มีจริง (เช่น `/api/v1/products/a/b`) Spring Security จะตอบ `403 Forbidden` (body ว่าง) แทน JSON error `{code, message, fieldErrors, traceId}`
- **แนวทางแก้ไขที่เสนอ**: เพิ่ม handler สำหรับ `NoResourceFoundException` / `HttpRequestMethodNotSupportedException` ใน `@RestControllerAdvice` และตรวจสอบ behavior ของ `/error`

### [Medium] CR-004: `V3__inventory.sql` บันทึก `inventory_transactions` จาก Trigger โดยไม่มี `actor_id`
- **ตำแหน่งที่พบ**: [V3__inventory.sql](../../backend/src/main/resources/db/migration/V3__inventory.sql#L40-L95) (บรรทัด 40 และ 88–91)
- **เงื่อนไขที่ทำให้เกิดปัญหา**: `record_reservation()` insert ลง `inventory_transactions(ingredient_id, order_id, kind, amount)` โดยเว้น `actor_id` และ `reason` เป็น `NULL`
- **ผลกระทบ**: สำหรับ flow `RESERVE`/`RELEASE`/`CONSUME` จะไม่ทราบผู้ดำเนินการในตาราง `inventory_transactions` โดยตรง (ต้องไป join กับ `order_status_history` แทน) — ส่วน `CHECK (reserved <= on_hand)`, immutability triggers (`reject_history_change()`), และ idempotency/unique constraints ใน `V2`–`V4` ออกแบบมาได้รัดกุมมาก
- **แนวทางแก้ไขที่เสนอ**: ยืนยันในเอกสาร `docs/database/` ว่าผู้ดำเนินการของการจอง/ตัดสต็อกตามออเดอร์ให้อ้างอิงจาก `order_status_history.actor_id` หรือส่ง session/context setting เข้า trigger เมื่อเริ่มพัฒนา Backend รอบ 2

### [Medium] CR-005: `V1__catalog.sql` (`numeric(10,2)`) vs `V2__store.sql` (`thb numeric(12,2)`) และ `description NOT NULL`
- **ตำแหน่งที่พบ**: [V1__catalog.sql](../../backend/src/main/resources/db/migration/V1__catalog.sql#L4-L5), [V2__store.sql](../../backend/src/main/resources/db/migration/V2__store.sql#L1-L49), [Product.java](../../backend/src/main/java/com/brewspace/product/Product.java#L14)
- **เงื่อนไขที่ทำให้เกิดปัญหา**: `V1` ใช้ `numeric(10,2)` ตามสัญญารอบแรกและ `Product.java` ตรงกันแล้ว, ส่วน `V2` สร้าง domain `thb` เป็น `numeric(12,2)` สำหรับ `product_variants` และตารางอื่นตามแผนหลัก §9 (widening จาก `10,2` → `12,2` ปลอดภัยทางข้อมูล แต่ต้องระวัง JPA precision เมื่อเขียน Entity รอบถัดไป) และ `products.description` เป็น `NOT NULL` ขณะที่ TypeScript types ยอมรับ `null`
- **แนวทางแก้ไขที่เสนอ**: ระบุให้ชัดเจนในคู่มือ Backend/DB ว่า `products.price` ใช้ `precision=10, scale=2` ส่วนตาราง `V2+` ใช้ `precision=12, scale=2` (หรือ migrate `products.price` ในภายหลัง)

### [Medium] CR-006: Client-side page filter ใน `MenuPage.tsx` และข้อจำกัดของ `prototypes/pickup/`
- **ตำแหน่งที่พบ**: [MenuPage.tsx](../../frontend/src/pages/MenuPage.tsx), [prototypes/pickup/test.mjs](../../prototypes/pickup/test.mjs#L10-L35), [Pickup.java](../../prototypes/pickup/Pickup.java#L16-L31)
- **เงื่อนไขที่ทำให้เกิดปัญหา**:
  - `MenuPage.tsx` กรองค้นหาเฉพาะ 20 รายการในหน้าปัจจุบัน (ยอมรับได้ในรอบแรก รอบ `FR-010` ต้องย้ายไป server)
  - `prototypes/pickup/test.mjs` บรรทัด 35 เขียนทับ `sample.geojson` ทุกครั้งที่รัน และ `Pickup.java` คืน exit code `0` พร้อมข้อมูลร้านสมมติเมื่อพิกัดผิด
- **ผลกระทบ**: อาจสับสนหากรัน `prototypes/pickup/test.mjs` ใน CI แล้วไฟล์เปลี่ยน หรือค้นหาเมนูไม่เจอเมื่อสินค้าเกิน 1 หน้า
- **แนวทางแก้ไขที่เสนอ**: ปรับ `prototypes/pickup/test.mjs` ให้เทียบแบบ read-only และย้าย search/filter ไป API ในรอบถัดไป

### [Low] CR-007: Tailwind v4 Cascade (`index.css` vs `brew.css`) และขาด Negative Cases ใน `tests/api/catalog.test.mjs`
- **ตำแหน่งที่พบ**: [index.css](../../frontend/src/styles/index.css), [brew.css](../../frontend/src/styles/brew.css), [catalog.test.mjs](../../tests/api/catalog.test.mjs)
- **เงื่อนไขที่ทำให้เกิดปัญหา**: `index.css` และ `brew.css` นิยาม tokens ที่ชื่อคล้ายกัน (`--brew-muted` vs `--brew-text-muted`) และ `brew.css` import แบบ unlayered หลัง Tailwind; ส่วน `catalog.test.mjs` ยังไม่ทดสอบ malformed UUID (`/bad`) และ negative `page`/`size`
- **แนวทางแก้ไขที่เสนอ**: รวม `:root` tokens ไว้ที่ `brew.css` แหล่งเดียว และใช้ `check-contract.mjs --mode=live` ควบคู่กับ `catalog.test.mjs`

---

## 3. ผลการรันตรวจสอบจริงในเครื่อง (Test Execution Log)

| การตรวจสอบ | คำสั่งที่รัน | ผลลัพธ์จริง | หมายเหตุ / Blocker |
|---|---|---|---|
| Contract Checker Self-Test | `node docs/review/check-contract.mjs --self-test` | **PASS** (valid 4/4, caught broken 4/4) | รันหลังแก้ไขล่าสุด |
| Static Repo & Security Scan | `node docs/review/check-contract.mjs --mode=static` | **PASS=16 WARN=1 PENDING=0 FAIL=0** | ไม่พบ secret ใน repo |
| UI Prototype Verification | `node --test docs/ui/prototype/verify.mjs` | **PASS (5/5)** | ตรวจ tokens, contrast, landmarks |
| Preview Server Unit Test | `node --test tools/catalog-preview/server.test.mjs` | **PASS (1/1)** | ทดสอบเฉพาะ mock preview |
| Frontend Unit Tests | `Set-Location frontend; cmd /c npm test` | **FAIL (9 passed, 1 failed)** | ติด `CR-001` ที่ `ProductDetailPage.test.tsx:54` |
| Live API Contract Check | `node docs/review/check-contract.mjs --mode=live --base-url=http://localhost:8080` | **FAIL (`fetch failed`)** | ไม่มี API server รันบน `localhost:8080` |
| Backend Maven (`mvn test`) | `mvn -v` | **Blocked** | เครื่องไม่มี `mvn` ใน `PATH` และไม่มี `mvnw` |
| PostgreSQL Migration Check | `psql --version` | **Blocked** | เครื่องไม่มี `psql` ใน `PATH` (มี `Docker 29.5.3` แต่ไม่ได้สตาร์ท container) |
