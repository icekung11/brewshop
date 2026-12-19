# PR Review Checklist & Risk Matrix — BrewSpace

ใช้ตรวจก่อนเปิดหรืออนุมัติ Pull Request โดยแบ่งเป็น **เกณฑ์รอบแรก (Catalog Menu & Detail)** และ **เกณฑ์ขยายสำหรับ MVP เต็มระบบ**

---

## 1. เกณฑ์ตรวจ PR รอบแรก (Catalog Menu & Detail)

### 1.1 Database & Flyway (`Database Optimizer`)
- [ ] มีไฟล์ `backend/src/main/resources/db/migration/V1__catalog.sql` และเอกสารใน `docs/database/` (`NFR-028`)
- [ ] ตาราง `products` ตรงตามสัญญาร่วม:
  - `id UUID PRIMARY KEY`
  - `name VARCHAR(...) NOT NULL` (ไม่ว่างเปล่า)
  - `description TEXT`
  - `price NUMERIC(10,2) NOT NULL CHECK (price >= 0)` (`BRULE-002` — หากปรับเป็น `12,2` ตามแผนหลัก §9 ต้องตกลงร่วมกันทั้งทีม)
  - `available BOOLEAN NOT NULL DEFAULT TRUE`
- [ ] มีข้อมูลตัวอย่าง (seed data) ที่รันซ้ำหรือทดสอบบน clean PostgreSQL ได้จริง และควรมีทั้งสินค้าที่ `available = true` และ `available = false` (`FR-017`)
- [ ] ไม่แก้ไขอดีตของ migration ที่เคย merge แล้ว (immutable migrations)

### 1.2 Backend Spring Boot & REST Contract (`Backend Architect`)
- [ ] ใช้ Java 21 (`<java.version>21</java.version>`) และโครงสร้าง package-by-feature ใต้ `com.brewspace.*` (`NFR-022`)
- [ ] **แยก DTO ออกจาก Entity** (`NFR-023`): `@RestController` ต้องไม่รับหรือคืน JPA `@Entity` โดยตรง
- [ ] **เงิน/ราคา** (`BRULE-002`): ใช้ `BigDecimal` ใน Entity/Service/DTO ห้ามใช้ `double` หรือ `float`; เมื่อ serialize เป็น JSON ต้องเป็นตัวเลขสกุลบาท (เช่น `85.00` หรือ `85`) ไม่ใช่ string
- [ ] `GET /api/v1/products?page=0&size=20`:
  - คืน HTTP `200` พร้อม `{content: [{id, name, description, price, available}], page, size, totalElements}`
  - รองรับค่าเริ่มต้น `page=0`, `size=20` และ validate ขอบเขต (เช่น `page >= 0`, `1 <= size <= 100`) (`NFR-004`, `NFR-013`)
  - ใช้ parameterized query / Spring Data `Pageable` ไม่ต่อ string SQL (`NFR-010`)
- [ ] `GET /api/v1/products/{id}`:
  - คืน HTTP `200` พร้อมสินค้าหนึ่งชิ้น (`id` UUID, `price` number, `available` boolean)
  - กรณีไม่พบสินค้าคืน HTTP `404` พร้อม `{code, message, fieldErrors, traceId}` (`NFR-024`)
  - กรณี `{id}` ไม่ใช่ UUID หรือ query param ผิดช่วง คืน HTTP `400` (หรือตามสัญญาที่ทีมตกลง) พร้อมโครงสร้าง error เดียวกัน — **ห้ามคืน `500` หรือ stacktrace**
- [ ] มี `@RestControllerAdvice` กลาง, มี `traceId` ใน error body, และไม่ log ข้อมูลลับ/stacktrace ออกให้ client (`NFR-015`, `NFR-024`)
- [ ] มี unit/integration tests สำหรับ Controller/Service/Validation ที่รันผ่านจริง

### 1.3 Frontend React + Vite + Tailwind (`Frontend Developer`)
- [ ] ตั้งค่า Vite proxy ส่ง `/api` ไปยัง `http://localhost:8080` (ไม่ hardcode URL โปรดักชันหรือ secret ใน client)
- [ ] มีหน้ารายการเมนูและหน้ารายละเอียดสินค้า แสดงชื่อ คำอธิบาย ราคาสกุลบาท (THB) และสถานะความพร้อมขาย (`available`)
- [ ] ครบทั้ง 4 สถานะ async ตาม §12.6:
  - **Loading state** (skeleton / indicator)
  - **Error state** (ข้อความเข้าใจง่ายเป็นภาษาไทย พร้อมปุ่มลองใหม่ `NFR-032`)
  - **Empty state** (กรณีไม่มีสินค้าหรือค้นหาไม่พบ)
  - **Unavailable state** (แสดง badge/ข้อความชัดเจนเมื่อ `available === false` `FR-017`)
- [ ] import `frontend/src/styles/brew.css` (ไม่แก้ไขหรือเขียนทับไฟล์ของ UI/UX โดยพลการ)
- [ ] ไม่นำข้อมูลร้านสมมติจาก `prototypes/pickup/` (`demo=true`, `1 ถนนตัวอย่าง`) ไปปนในหน้าจริงโดยไม่ระบุแหล่งยืนยัน

### 1.4 UI/UX & Styles (`UI/UX Designer`)
- [ ] มี `frontend/src/styles/brew.css` และไฟล์ออกแบบ/prototype ใน `docs/ui/`
- [ ] ใช้ Design Tokens ตรงตามแผนหลัก §12.2:
  - Primary `#3E2723`, Background `#F8F4ED`, Surface `#FFFFFF`, Accent `#65734B`, Text `#241C18`, Muted `#6B625B`, Border `#DED6CC`, Success `#166534`, Warning `#92400E`, Error `#B91C1C`
  - ฟอนต์ `Noto Sans Thai` + `Inter` และ `Playfair Display` (Latin display)
- [ ] Responsive 360–1440px ไม่มี horizontal overflow (`NFR-029`), touch target `>= 44px` (`§12.2`), contrast และ focus indicator ชัดเจน (`NFR-033`)

### 1.5 API Tests & Security Hygiene (`API Tester` & ทุกบทบาท)
- [ ] มีชุดทดสอบใน `tests/api/` ใช้ `node --test` ทดสอบ contract กับ API จริง (รวม `200` list, `200` detail, `404` error schema, และกรณี input ผิดรูปแบบ)
- [ ] **ห้ามอ้างว่าผ่านถ้ายังไม่มี API server รันจริง** — รายงานผลต้องระบุคำสั่งที่รันจริงและผลจริง
- [ ] **No Secrets (`NFR-014`)**: ไม่มี password จริง, JWT secret, API key, หรือ `.env` ใน repository (ยกเว้น `.env.example` ที่มี placeholder)
- [ ] รัน `node docs/review/check-contract.mjs --mode=all` ผ่านก่อน merge (เมื่อมี server รันอยู่)

---

## 2. ความเสี่ยงสำคัญที่ต้องตรวจเข้มข้นใน MVP รอบถัดไป

| ความเสี่ยง | อ้างอิง | สิ่งที่ Reviewer ต้องตรวจใน PR ถัดไป |
|---|---|---|
| **Price Tampering** | `BRULE-004`, `TC-09` | Server คำนวณราคาจาก DB เสมอ ห้ามเชื่อราคา/ส่วนลดที่ส่งมาจาก client |
| **Stock Race Condition / Negative Stock** | `NFR-016`, `NFR-017`, `BRULE-006`, `TC-06` | Lock แถว `ingredients` ในลำดับคงที่ (ป้องกัน deadlock), ตรวจ `on_hand - reserved >= qty`, มี `CHECK (reserved >= 0 AND reserved <= on_hand)` |
| **Duplicate Order / Payment** | `NFR-018`, `BRULE-013`, `TC-11` | บังคับ `Idempotency-Key` และ unique constraint ใน DB สำหรับ payment/point event |
| **IDOR / Broken Access Control** | `NFR-009`, `BRULE-014`, `TC-10` | ตรวจทั้ง role และ `order.userId == currentUser.id` ทุก endpoint ที่เข้าถึงทรัพยากรส่วนตัว |
| **Invalid State Transition** | `BRULE-019`, `TC-08` | ตรวจ current state ฝั่ง server ก่อนเปลี่ยนสถานะ; state ผิดลำดับคืน `409 Conflict` |
| **External Call Inside DB Lock** | แผนหลัก §10 | ห้ามเรียก gateway/external HTTP ขณะถือ DB row lock |

---

## 3. เกณฑ์อนุมัติ PR (Reviewer Decision Rules)

- **Request Changes ทันที** หากพบ: Secret ใน repo (`NFR-014`), `double`/`float` สำหรับเงิน (`BRULE-002`), Controller คืน Entity โดยตรง (`NFR-023`), SQL concatenation (`NFR-010`), API คืน `500` หรือขาด `code/message/fieldErrors/traceId`, หรืออ้างผลทดสอบโดยไม่ได้รันจริง
- **Approve with Notes** ได้เฉพาะประเด็นย่อยที่ไม่กระทบ contract, security หรือ data integrity และมี issue/follow-up ชัดเจน
