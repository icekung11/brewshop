# แผนงาน Code Reviewer — BrewSpace

| รายการ | รายละเอียด |
|---|---|
| บทบาท | Code Reviewer |
| เอกสารอ้างอิงหลัก | [BrewSpace-Project-Plan.md](../../BrewSpace-Project-Plan.md) |
| เอกสารประกอบที่มีในพื้นที่งาน | [BrewSpace-Solution-Engineer-Plan.md](../../BrewSpace-Solution-Engineer-Plan.md), [pickup.md](../testing/pickup.md), [prototypes/pickup/](../../prototypes/pickup/Pickup.java) |
| สถานะพื้นที่งาน ณ วันที่จัดทำ | มีเฉพาะเอกสารแผนและต้นแบบ `prototypes/pickup/`; ยังไม่พบไฟล์ส่งมอบของ Backend, Database, Frontend, UI/UX และ API Tester |
| ขอบเขตงานรอบแรก | ตรวจไฟล์ที่มีจริงใน repository และสร้าง `docs/review/` พร้อม PR checklist และสคริปต์ตรวจ contract ที่รันได้ในเครื่อง |

---

## 1. สรุปเป้าหมายและขอบเขต MVP

### 1.1 ขอบเขตรอบแรก (Catalog Menu & Product Detail)
> **ข้อกำหนดจริงจากสัญญาร่วมรอบแรก** (แยกจากข้อเสนอเพิ่มเติมของ Reviewer):
- **API Contract**:
  - `GET /api/v1/products?page=0&size=20` → `{content: [{id, name, description, price, available}], page, size, totalElements}`
  - `GET /api/v1/products/{id}` → สินค้าหนึ่งชิ้น (`id` เป็น UUID, `price` เป็นตัวเลขสกุลบาท)
  - กรณีไม่พบ (`404`) → body มี `{code, message, fieldErrors, traceId}`
- **Database Schema**:
  - PostgreSQL table `products(id uuid, name varchar, description text, price numeric(10,2), available boolean)`
- **Frontend & UI/UX**:
  - React + TypeScript + Vite + Tailwind CSS เชื่อม API ผ่าน proxy `localhost:8080`
  - มีหน้ารายการสินค้าและรายละเอียดสินค้า พร้อม loading / error / empty states
  - import `frontend/src/styles/brew.css` (ที่ UI/UX เป็นผู้จัดทำ) ตามสีและฟอนต์ในแผนหลัก
- **Testing & Verification**:
  - `tests/api/` ใช้ `node --test` ทดสอบ contract กับ API จริงในเครื่อง

### 1.2 ขอบเขต MVP เต็มระบบ (อ้างอิง BrewSpace-Project-Plan.md หมวด 1.1 และ 4)
- ร้านเดียว สกุลเงิน THB เขตเวลา `Asia/Bangkok`
- ครอบคลุม Auth/RBAC (`FR-001`..`FR-008` ยกเว้น P2), Product (`FR-009`..`FR-017`), Cart (`FR-018`..`FR-024` ยกเว้นคูปอง P2), Order (`FR-025`..`FR-032`), Mock Payment (`FR-033`, `FR-035`..`FR-037`), Inventory (`FR-039`..`FR-044`, `FR-046`..`FR-047`), Reporting พื้นฐาน (`FR-057`..`FR-059`, `FR-063`), Audit (`FR-065`..`FR-066`)
- **นอกขอบเขต MVP**: Delivery, หลายสาขา, Payment Gateway จริง (P3), Loyalty/Coupons/Email verification/CSV export (P2), บัญชีภาษีเต็มรูปแบบ

---

## 2. การแยกข้อกำหนดจริงออกจากข้อเสนอของ Code Reviewer

| หัวข้อ | ข้อกำหนดจริง (จาก SRS และสัญญาร่วม) | ข้อเสนอของ Code Reviewer |
|---|---|---|
| สัญญา Error 404 | มี `code`, `message`, `fieldErrors`, `traceId` (หมวด 11 และสัญญาร่วม) | เสนอให้ `fieldErrors` เป็น `[]` เสมอเมื่อไม่ใช่ validation error (ไม่ใช้ `null`) และกำหนดกรณี UUID ผิดรูปแบบให้คืน `400` พร้อมโครงสร้าง error เดียวกัน |
| ประเภทข้อมูลราคา | `numeric(10,2)` ใน PostgreSQL (สัญญาร่วม) / `NUMERIC(12,2)` (แผนหลัก §9); JSON `price` เป็นตัวเลขบาท; ใช้ `BigDecimal` ไม่ใช้ `double` (`BRULE-002`) | เสนอให้ตรวจทศนิยมไม่เกิน 2 ตำแหน่งและค่า `>= 0` ทั้งในระดับ DB `CHECK (price >= 0)` และ Bean Validation `@DecimalMin("0.00")` |
| Pagination bounds | `page=0&size=20` มี `page, size, totalElements` และ `NFR-004` | เสนอให้จำกัด `page >= 0` และ `1 <= size <= 100` (หรือ cap สูงสุด) เพื่อป้องกัน unbounded query / DoS |
| การจัดส่งและรันสคริปต์ตรวจ | สร้าง `docs/review/` พร้อม checklist และสคริปต์ตรวจ contract ที่รันได้ | เสนอสคริปต์ `docs/review/check-contract.mjs` (Node.js built-in ไม่มี dependency ภายนอก) รองรับ `--mode=static`, `--mode=live`, และ `--self-test` |
| Static review rules | `NFR-014` (secrets นอก repo), `NFR-015` (ไม่ log token/password), `NFR-026` (code review), หมวด 15 DoD | เสนอให้ห้ามแก้ไขงานของบทบาทอื่นระหว่างรีวิว และบังคับแยกผลตรวจจริงออกจากรายการที่รอทีมส่งมอบ |

---

## 3. รายการไฟล์ที่เสนอในความรับผิดชอบของ Code Reviewer

1. `docs/plans/code-reviewer.md` — แผนงานบทบาท Code Reviewer (ไฟล์นี้)
2. `docs/review/initial-code-review.md` — รายงานตรวจไฟล์ที่มีจริงใน repository ปัจจุบัน แยกความเสี่ยง ข้อสังเกตที่มีไฟล์และบรรทัดอ้างอิง และรายการที่รอทีมอื่นส่งมอบ
3. `docs/review/pr-checklist.md` — เกณฑ์ตรวจ PR และความเสี่ยงสำหรับรอบแรก (Catalog) และ MVP ครอบคลุม Backend, Database, Frontend, UI/UX และ API Testing
4. `docs/review/check-contract.mjs` — สคริปต์ตรวจ contract และ static compliance ที่รันได้จริงด้วย Node.js (รองรับ static repo check, live HTTP contract check, และ self-test ด้วย mock server ชั่วคราว)

---

## 4. อ้างอิง BR / FR / NFR / BRULE ที่เกี่ยวข้องกับงาน Review

| รหัส | เนื้อหาโดยย่อ | สิ่งที่ Code Reviewer ใช้ตรวจ |
|---|---|---|
| `BR-009`, `BR-010` | ลดความผิดพลาดด้านราคา และปกป้องข้อมูลข้ามสิทธิ์ | ตรวจการคำนวณ/ชนิดเงิน (`BigDecimal`) และการตรวจ ownership/RBAC เมื่อมี endpoint ที่มีสิทธิ์เฉพาะ |
| `FR-009`, `FR-017` | แสดงเมนู และตรวจสอบความพร้อมขาย | ตรวจว่า `GET /api/v1/products` และ `/{id}` คืน `available` ถูกต้อง ไม่ซ่อน error และรองรับสินค้าไม่พร้อมขาย |
| `NFR-004`, `NFR-005` | Pagination และ query plan/index | ตรวจการใช้ `Pageable`/pagination response ครบฟิลด์ (`content, page, size, totalElements`) และ index ที่เหมาะสม |
| `NFR-009`–`NFR-015` | Security (RBAC, SQLi, XSS, input validation, no secrets, no sensitive logs) | ตรวจ parameterized query, Bean Validation, error message ไม่รั่ว stacktrace/SQL, ไม่ commit `.env`/secret |
| `NFR-016`–`NFR-018` | Integrity (atomic tx, stock bounds, idempotency) | ตรวจ boundary ของ service layer transaction และกฎ `CHECK` constraint (สำหรับรอบถัดไปและฐานข้อมูล) |
| `NFR-022`–`NFR-028` | Modular monolith, DTO/Entity separation, Global exception handling, OpenAPI, Review, Coverage 80%, Flyway | ตรวจ package-by-feature, ไม่ expose JPA Entity ออกทาง Controller โดยตรง, มี `@RestControllerAdvice` คืน `{code, message, fieldErrors, traceId}`, ใช้ Flyway |
| `NFR-029`, `NFR-031`–`NFR-033` | Responsive 360–1440px, ภาษาไทยหลัก, error บอกวิธีแก้ไข, WCAG 2.2 AA | ตรวจ UI/CSS tokens, semantic HTML/focus, loading/error/empty states และไม่ overflow ที่ 360px |
| `BRULE-002`, `BRULE-005` | ราคาไม่ติดลบ ใช้ `BigDecimal`, เมนูระงับ/หมดห้าม checkout | ตรวจ type ของ `price` ใน DB/Java/JSON และสถานะ `available` |
| DoD (หมวด 15) | Code reviewed, tests pass, migration tested on clean DB, API documented, responsive/error states checked, no secrets | ใช้เป็นเกณฑ์อนุมัติ PR ก่อนปิดรอบแรกและ MVP |

---

## 5. ลำดับงาน การประสานงาน และสิ่งที่ต้องรับ–ส่งให้ทีม

### 5.1 ลำดับงานของ Code Reviewer
1. อ่าน `BrewSpace-Project-Plan.md` และไฟล์ที่มีอยู่จริงใน workspace เพื่อบันทึก baseline ปัจจุบัน
2. เขียนแผนงาน `docs/plans/code-reviewer.md`
3. ตรวจไฟล์ที่มีอยู่จริงใน workspace แบบ read-only และจัดทำ `docs/review/initial-code-review.md` โดยแยกส่วนที่ตรวจจริงออกจากส่วนที่รอทีมส่ง
4. จัดทำเกณฑ์ตรวจ PR `docs/review/pr-checklist.md` ตามความเสี่ยงของรอบแรกและ MVP
5. พัฒนาและทดสอบ `docs/review/check-contract.mjs` ในเครื่องด้วย `--self-test` และ `--mode=static` โดยไม่แก้ไฟล์ของบทบาทอื่น
6. เมื่อทีมส่งมอบโค้ดจริง (Backend, DB, Frontend, UI/UX, API Tests) ให้รัน review รอบถัดไปและอัปเดตผลตรวจตามหลักฐานจริง

### 5.2 สิ่งที่ต้องรับจากแต่ละบทบาท

| บทบาท | สิ่งที่ Reviewer ต้องรับมาตรวจ |
|---|---|
| **Backend Architect** | `backend/pom.xml`, source code ใต้ `backend/src/main/java/com/brewspace/`, `application*.yml`, GlobalExceptionHandler, DTO/Controller/Service/Repository และ unit/integration tests |
| **Database Optimizer** | `backend/src/main/resources/db/migration/V1__catalog.sql`, seed data, และเอกสารใน `docs/database/` พร้อมผลทดสอบบน PostgreSQL สะอาด |
| **Frontend Developer** | `frontend/` (package.json, Vite proxy config, API client, หน้ารายการ/รายละเอียด, loading/error/empty states, tests) |
| **UI/UX Designer** | `frontend/src/styles/brew.css` และเอกสาร/prototype ใน `docs/ui/` |
| **API Tester** | ชุดทดสอบใน `tests/api/` (`node --test`) และรายงานผลรันจริงกับ API server |

### 5.3 สิ่งที่ Code Reviewer ส่งให้ทีม
- รายงานผลตรวจไฟล์จริงและช่องว่าง/ความเสี่ยงเรียงตามความรุนแรง (`docs/review/initial-code-review.md`)
- PR Review Checklist สำหรับทุกบทบาทใช้ตรวจก่อนส่ง PR (`docs/review/pr-checklist.md`)
- สคริปต์ตรวจ contract อัตโนมัติ `docs/review/check-contract.mjs` ที่ทุกบทบาทสามารถรันตรวจตัวเองในเครื่องก่อนเปิด PR

---

## 6. เกณฑ์ทดสอบและเกณฑ์ตรวจรับของงาน Code Reviewer

1. **ความถูกต้องของรายงานตรวจไฟล์จริง**: ทุกข้อสังเกตต้องอ้างอิง path และเลขบรรทัดจริงที่อ่านพบใน repository และแยกข้อเท็จจริงที่ยืนยันแล้วออกจากสมมติฐานหรือส่วนที่รอทีมส่ง
2. **การทดสอบสคริปต์ในเครื่อง**:
   - รัน `node docs/review/check-contract.mjs --self-test` ผ่านครบทุกกรณี (ทั้งกรณี contract ถูกต้องและกรณี contract ผิดพลาดที่ต้องถูกตรวจจับได้)
   - รัน `node docs/review/check-contract.mjs --mode=static` บน workspace จริงแล้วรายงานสถานะของไฟล์ที่มีและไฟล์ที่รอทีมอย่างถูกต้อง ไม่ crash และไม่แก้ไฟล์ใด ๆ ใน repo
3. **ความปลอดภัยและขอบเขต**: ไม่แก้ไขไฟล์ของบทบาทอื่น ไม่เพิ่ม secrets ไม่รันคำสั่ง deploy/push

---

## 7. ประเด็นที่ต้องตัดสินใจร่วมกับทีม (Open Questions)

1. **ความต่างของ precision ราคา (`NUMERIC(10,2)` vs `NUMERIC(12,2)`)**: สัญญาร่วมรอบแรกกำหนด `products.price` เป็น `numeric(10,2)` ขณะที่ `BrewSpace-Project-Plan.md` §9 ระบุ `NUMERIC(12,2)` — ทีม Backend และ Database ต้องยืนยันมาตรฐานเดียวกันก่อนสร้าง migration ถัดไป
2. **โครงสร้าง `fieldErrors` ใน error response**: กำหนดให้ชัดเจนว่ากรณี `404` (ไม่พบสินค้า) และ `400` (เช่น UUID ไม่ถูกต้องหรือ query param ผิดช่วง) จะคืน `fieldErrors` เป็น `[]` เสมอ หรือ array ของ `{field, message}` เฉพาะกรณี 400
3. **พฤติกรรมเมื่อ `id` ไม่ใช่ UUID (`GET /api/v1/products/abc`)**: ควรคืน `400 Bad Request` (validation/type mismatch) หรือ `404 Not Found` พร้อม error body `{code, message, fieldErrors, traceId}` (ต้องไม่คืน `500` หรือ Spring default whitelabel error)
4. **การกรองสินค้า `available = false` ใน Catalog สาธารณะ**: `GET /api/v1/products` ควรคืนสินค้าที่ `available = false` พร้อม badge "หมด" ตาม §12.4 ของแผนหลัก หรือซ่อนไว้เฉพาะสินค้าพร้อมขาย (ข้อมูลตัวอย่างใน `V1__catalog.sql` ควรมีทั้ง `available = true` และ `false` เพื่อทดสอบทั้งสองกรณี)
5. **การแยกข้อมูลตัวอย่าง `prototypes/pickup/`**: ตัดสินใจตามแผน SE (`BrewSpace-Solution-Engineer-Plan.md`) ว่าจะนำข้อมูลร้านสมมติออกจาก production build อย่างไรไม่ให้ปะปนกับระบบจริง
