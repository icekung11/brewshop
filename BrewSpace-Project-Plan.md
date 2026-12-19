# BrewSpace — Coffee Shop Management & Ordering System

> Project Plan / Software Requirements Specification (SRS) / UI Design Specification
> Version 0.1 — Draft | 16 ธันวาคม 2026

## 1. Project Overview

เว็บไซต์ร้านกาแฟสำหรับสั่งเครื่องดื่มออนไลน์และรับสินค้าที่ร้าน พร้อมระบบจัดการออเดอร์ วัตถุดิบ สมาชิก โปรโมชั่น และรายงานยอดขาย พัฒนาเพื่อฝึก Java Spring Boot, REST API, Database Transaction, Security และ Full-stack Integration

### 1.1 Scope
- ร้านเดียว สกุลเงิน THB เขตเวลา Asia/Bangkok
- ลูกค้าดูเมนู ปรับแต่งเครื่องดื่ม สั่งซื้อ ชำระเงินจำลอง และรับที่ร้าน
- พนักงานจัดคิวและเปลี่ยนสถานะออเดอร์
- ผู้ดูแลจัดการเมนู สูตร สต็อก และโปรโมชั่น เจ้าของดูรายงานและสิทธิ์
- ไม่รวมใน MVP: Delivery, หลายสาขา, Payment Gateway จริง, บัญชีภาษีเต็มรูปแบบ

### 1.2 Stakeholders
| Role | Responsibility |
|---|---|
| Guest | ดูเมนู ข้อมูลร้าน สมัครสมาชิก |
| Customer | สั่งซื้อ ติดตามออเดอร์ สะสมแต้ม |
| Barista | จัดเตรียมและส่งมอบสินค้า |
| Admin | จัดการเมนู สต็อก โปรโมชั่น และออเดอร์ |
| Owner | รายงาน สิทธิ์พนักงาน และตรวจสอบ Audit |

## 2. Business Requirements (BR)

| ID | Requirement | Success metric (เป้าหมายเสนอ) |
|---|---|---|
| BR-001 | เพิ่มช่องทางขายออนไลน์ | สั่งซื้อออนไลน์ได้ครบวงจร |
| BR-002 | ลดเวลารอคิว | ลด 30% เทียบ baseline |
| BR-003 | ลดข้อผิดพลาดในการรับออเดอร์ | ต่ำกว่า 1% |
| BR-004 | เพิ่มการซื้อซ้ำ | เพิ่ม 20% เทียบ baseline |
| BR-005 | เพิ่มประสิทธิภาพจัดการวัตถุดิบ | ความถูกต้องสต็อก 98% |
| BR-006 | ลดการขายเมื่อวัตถุดิบไม่พอ | ไม่มี stock ติดลบ |
| BR-007 | สนับสนุนการตัดสินใจ | รายงานยอดขายตรวจสอบย้อนกลับได้ |
| BR-008 | เพิ่มประสิทธิภาพพนักงาน | ออเดอร์มีสถานะและประวัติครบ |
| BR-009 | ลดความผิดพลาดด้านราคา | ราคาตรงกับกฎทุก test case |
| BR-010 | ปกป้องข้อมูล | ไม่มีการเข้าถึงข้ามสิทธิ์ใน security tests |

ตัวเลขเป็นสมมติฐานสำหรับวางแผน ต้องเก็บ baseline ก่อนอ้างผลทางธุรกิจจริง

## 3. Stakeholder Requirements Analysis (SRA)

| ID | Role | Requirement |
|---|---|---|
| SRA-001 | Customer | สมัครและเข้าสู่ระบบ |
| SRA-002 | Customer | ดูเมนูและราคา |
| SRA-003 | Customer | ปรับขนาด ความหวาน และท็อปปิง |
| SRA-004 | Customer | สั่งซื้อและชำระเงิน |
| SRA-005 | Customer | ติดตามออเดอร์ |
| SRA-006 | Customer | สะสมและแลกแต้ม |
| SRA-007 | Customer | ดูประวัติ |
| SRA-008 | Barista | ดูคิวออเดอร์ |
| SRA-009 | Barista | ดูรายละเอียดเครื่องดื่ม |
| SRA-010 | Barista | เปลี่ยนสถานะออเดอร์ |
| SRA-011 | Barista | แจ้งเมนูไม่พร้อมขาย |
| SRA-012 | Admin | จัดการเมนู |
| SRA-013 | Admin | จัดการหมวดหมู่ |
| SRA-014 | Admin | จัดการวัตถุดิบและสูตร |
| SRA-015 | Admin | จัดการโปรโมชั่น |
| SRA-016 | Admin | ตรวจสอบออเดอร์ |
| SRA-017 | Admin | จัดการบัญชีพนักงานตามสิทธิ์ |
| SRA-018 | Owner | ดูยอดขาย |
| SRA-019 | Owner | ดูต้นทุนและกำไรขั้นต้นโดยประมาณ |
| SRA-020 | Owner | ดูเมนูขายดี |
| SRA-021 | Owner | ตรวจสอบ Audit |
| SRA-022 | Owner | ส่งออกรายงาน |
| SRA-023 | Owner | กำหนดสิทธิ์พนักงาน |

## 4. Functional Requirements (FR)

M = MVP, P2 = Phase 2, P3 = Phase 3.

### Authentication

| ID | Requirement | Priority |
|---|---|---|
| FR-001 | สมัครสมาชิก | M |
| FR-002 | เข้าสู่ระบบและออกจากระบบ | M |
| FR-003 | ยืนยันอีเมล | P2 |
| FR-004 | รีเซ็ตรหัสผ่าน | P2 |
| FR-005 | ตรวจสอบสิทธิ์ RBAC | M |
| FR-006 | แก้ไขโปรไฟล์ | M |
| FR-007 | ระงับบัญชี | M |
| FR-008 | จัดการ Access/Refresh Token | M |

### Product

| ID | Requirement | Priority |
|---|---|---|
| FR-009 | แสดงเมนู | M |
| FR-010 | ค้นหา | M |
| FR-011 | กรองหมวดหมู่ | M |
| FR-012 | เพิ่ม แก้ไข ระงับเมนู | M |
| FR-013 | อัปโหลดรูป | M |
| FR-014 | กำหนดราคาตามขนาด | M |
| FR-015 | กำหนดระดับความหวาน | M |
| FR-016 | จัดการท็อปปิง | M |
| FR-017 | ตรวจสอบความพร้อมขาย | M |

### Cart

| ID | Requirement | Priority |
|---|---|---|
| FR-018 | เพิ่มสินค้า | M |
| FR-019 | เปลี่ยนจำนวน | M |
| FR-020 | ลบสินค้า | M |
| FR-021 | แก้ไขตัวเลือก | M |
| FR-022 | คำนวณราคารวม | M |
| FR-023 | ใช้คูปอง | P2 |
| FR-024 | ตรวจสอบราคาและสต็อกก่อน checkout | M |

### Order

| ID | Requirement | Priority |
|---|---|---|
| FR-025 | สร้างออเดอร์ | M |
| FR-026 | สร้างเลขออเดอร์ไม่ซ้ำ | M |
| FR-027 | บันทึกราคาและตัวเลือก ณ เวลาซื้อ | M |
| FR-028 | ดูสถานะ | M |
| FR-029 | เปลี่ยนสถานะตามกฎ | M |
| FR-030 | ยกเลิกตามเงื่อนไข | M |
| FR-031 | ดูประวัติ | M |
| FR-032 | บันทึกประวัติสถานะ | M |

### Payment

| ID | Requirement | Priority |
|---|---|---|
| FR-033 | Mock Payment | M |
| FR-034 | เชื่อม QR Payment Gateway จริง | P3 |
| FR-035 | บันทึกธุรกรรม | M |
| FR-036 | ตรวจสอบสถานะจ่ายเงิน | M |
| FR-037 | ป้องกันประมวลผลซ้ำ | M |
| FR-038 | คืนเงินตามเงื่อนไข | P2 |

### Inventory

| ID | Requirement | Priority |
|---|---|---|
| FR-039 | จัดการวัตถุดิบ | M |
| FR-040 | รับวัตถุดิบ | M |
| FR-041 | กำหนดสูตร | M |
| FR-042 | คำนวณวัตถุดิบที่ใช้ | M |
| FR-043 | สำรองเมื่อสร้างออเดอร์ | M |
| FR-044 | ตัดสต็อกเมื่อเริ่มผลิต | M |
| FR-045 | แจ้งเตือนใกล้หมด | P2 |
| FR-046 | บันทึกธุรกรรมสต็อก | M |
| FR-047 | คืนยอดสำรองเมื่อยกเลิก | M |
| FR-048 | ดูประวัติการใช้ | P2 |

### Loyalty & Promotion

| ID | Requirement | Priority |
|---|---|---|
| FR-049 | สะสมแต้มเมื่อสำเร็จ | P2 |
| FR-050 | ดูแต้ม | P2 |
| FR-051 | แลกแต้ม | P2 |
| FR-052 | บันทึกธุรกรรมแต้ม | P2 |
| FR-053 | สร้างคูปอง | P2 |
| FR-054 | กำหนดวันหมดอายุ | P2 |
| FR-055 | จำกัดจำนวนครั้ง | P2 |
| FR-056 | ตรวจสอบเงื่อนไข | P2 |

### Reporting

| ID | Requirement | Priority |
|---|---|---|
| FR-057 | ยอดขายตามช่วงเวลา | M |
| FR-058 | จำนวนออเดอร์ | M |
| FR-059 | เมนูขายดี | M |
| FR-060 | ต้นทุนวัตถุดิบ | P2 |
| FR-061 | กำไรขั้นต้นโดยประมาณ | P2 |
| FR-062 | ส่งออก CSV | P2 |
| FR-063 | รายการวัตถุดิบใกล้หมด | M |
| FR-064 | สถิติซื้อซ้ำ | P2 |

### Audit & Notification

| ID | Requirement | Priority |
|---|---|---|
| FR-065 | บันทึก Audit Log | M |
| FR-066 | บันทึกผู้ดำเนินการและเวลา | M |
| FR-067 | แจ้งสถานะออเดอร์ | P2 |
| FR-068 | แจ้งออเดอร์ใหม่ | P2 |
| FR-069 | แจ้งสต็อกต่ำ | P2 |

## 5. Non-Functional Requirements (NFR)

| ID | Category | Requirement / Acceptance target |
|---|---|---|
| NFR-001 | Performance | API p95 ≤ 500 ms ยกเว้น external services ภายใต้ load test 100 concurrent users |
| NFR-002 | Performance | ทดสอบ 100 concurrent users พร้อมรายงาน error rate < 1% |
| NFR-003 | Performance | LCP ≤ 2.5s ภายใต้ mobile test profile ที่บันทึกไว้ |
| NFR-004 | Performance | Pagination สำหรับรายการจำนวนมาก |
| NFR-005 | Performance | ตรวจ query plan และ index ของ query สำคัญ |
| NFR-006 | Security | HTTPS ใน production |
| NFR-007 | Security | BCrypt password hash |
| NFR-008 | Security | Spring Security |
| NFR-009 | Security | ตรวจ role และ ownership ทุก protected endpoint |
| NFR-010 | Security | Parameterized queries ป้องกัน SQL injection |
| NFR-011 | Security | XSS protection และ CSRF สำหรับ cookie-based auth |
| NFR-012 | Security | Rate limit login |
| NFR-013 | Security | Server-side input validation |
| NFR-014 | Security | Secrets อยู่นอก repository |
| NFR-015 | Security | ไม่ log password/token |
| NFR-016 | Integrity | Atomic transaction ใน checkout และ inventory |
| NFR-017 | Integrity | Stock/reserved ไม่ติดลบ และ reserved ≤ on_hand |
| NFR-018 | Integrity | Idempotency สำหรับ order/payment |
| NFR-019 | Reliability | Backup รายวันใน production |
| NFR-020 | Reliability | RPO ≤ 24 ชั่วโมง |
| NFR-021 | Reliability | RTO ≤ 4 ชั่วโมง ทดสอบ restore |
| NFR-022 | Maintainability | Modular monolith + layered architecture |
| NFR-023 | Maintainability | แยก DTO/Entity |
| NFR-024 | Maintainability | Global exception handling |
| NFR-025 | Maintainability | OpenAPI documentation |
| NFR-026 | Maintainability | Git และ code review |
| NFR-027 | Testing | Business logic line coverage เป้าหมาย 80% |
| NFR-028 | Maintainability | Flyway migration |
| NFR-029 | Usability | Responsive 360–1440px ไม่มี horizontal overflow ที่ไม่จำเป็น |
| NFR-030 | Compatibility | ทดสอบ Chrome, Edge, Firefox, Safari |
| NFR-031 | Usability | ไทยเป็นหลัก อังกฤษ Phase 2 |
| NFR-032 | Usability | Error message ระบุวิธีแก้ไข |
| NFR-033 | Accessibility | เป้าหมาย WCAG 2.2 AA, keyboard, focus, contrast |
| NFR-034 | Usability | Customer journey ทำได้ครบผ่านมือถือ |

## 6. Business Rules (BRULE)

| ID | Rule |
|---|---|
| BRULE-001 | Email normalized และ unique |
| BRULE-002 | ราคาไม่ติดลบ ใช้ BigDecimal ไม่ใช้ double สำหรับเงิน |
| BRULE-003 | จำนวนสินค้าเป็นจำนวนเต็มบวก |
| BRULE-004 | Backend คำนวณราคาจากข้อมูลที่เชื่อถือได้ ไม่รับยอดรวมจาก client |
| BRULE-005 | เมนูที่ระงับหรือหมดไม่สามารถ checkout |
| BRULE-006 | สำรองวัตถุดิบแบบ atomic; available = on_hand - reserved |
| BRULE-007 | ลูกค้ายกเลิกเองได้ก่อน PREPARING; ออเดอร์จ่ายแล้วต้องคืนเงินตามนโยบาย |
| BRULE-008 | Order item เก็บ snapshot ชื่อ ราคา ตัวเลือก สูตร และต้นทุนที่เกี่ยวข้อง |
| BRULE-009 | คูปองหมดอายุใช้ไม่ได้ |
| BRULE-010 | แต้มไม่ติดลบ |
| BRULE-011 | ให้แต้มเมื่อ COMPLETED เพียงครั้งเดียว |
| BRULE-012 | การเปลี่ยนสต็อกมี ledger เสมอ |
| BRULE-013 | Payment/point event unique เพื่อกันการทำซ้ำ |
| BRULE-014 | ลูกค้าอ่านเฉพาะออเดอร์ของตน |
| BRULE-015 | Audit log เป็น append-only ผ่าน application |
| BRULE-016 | ออเดอร์รอชำระหมดอายุหลัง 10 นาที (ค่าที่เสนอ) และปล่อย reservation |
| BRULE-017 | หากชำระล่าช้าหลังหมดอายุ ต้องไม่ยืนยันออเดอร์อัตโนมัติ; ส่งเข้าสู่ refund/reconciliation |
| BRULE-018 | การแก้สต็อกต้องไม่ลด on_hand ต่ำกว่า reserved |
| BRULE-019 | ปฏิบัติการเปลี่ยนสถานะต้องตรวจ current state และ permission ฝั่ง server |

## 7. Requirements Traceability Matrix (ตัวอย่าง)

| BR | SRA | FR | Acceptance test |
|---|---|---|---|
| BR-001 | 002–004 | 009–038 | TC-01 checkout สำเร็จ |
| BR-002 | 005,008–010 | 028–032 | TC-02 ติดตามสถานะ |
| BR-003 | 003,009 | 021,027 | TC-03 ตัวเลือกตรงกับออเดอร์ |
| BR-004 | 006–007 | 031,049–056 | TC-04 แต้มไม่ซ้ำ |
| BR-005 | 014 | 039–048 | TC-05 ตรวจ ledger |
| BR-006 | 011,014 | 024,042–047 | TC-06 แข่งซื้อแก้วสุดท้าย |
| BR-007 | 018–022 | 057–064 | TC-07 ยอดขายตรงข้อมูลจริง |
| BR-008 | 008–010 | 029,032 | TC-08 คิวพนักงาน |
| BR-009 | 003,015 | 022,023,056 | TC-09 ป้องกันแก้ราคาจาก client |
| BR-010 | 017,023 | 005,065–066 | TC-10 ป้องกัน IDOR |

## 8. Technology Stack & Architecture

| Layer | Technology |
|---|---|
| Frontend | React + TypeScript + Vite + Tailwind CSS |
| Backend | Java 21 LTS, Spring Boot, Maven |
| API | Spring Web, REST, OpenAPI |
| Security | Spring Security, JWT access token + rotating refresh token |
| Persistence | Spring Data JPA, Hibernate, PostgreSQL, Flyway |
| Validation | Jakarta Bean Validation |
| Testing | JUnit, Mockito, Testcontainers, Playwright, JMeter |
| Deployment | Docker Compose, GitHub Actions, HTTPS reverse proxy |
| Optional | Redis, WebSocket, object storage |

เลือก Spring Boot รุ่น stable ที่รองรับ Java 21 และตรวจ compatibility ของ dependencies เมื่อเริ่มโครงการ ไม่ล็อกเลขเวอร์ชันที่ยังไม่ได้ตรวจสอบ

```mermaid
flowchart TD
    C[Customer Web] --> API[Spring Boot REST API]
    S[Staff Dashboard] --> API
    API --> SEC[Spring Security]
    SEC --> M[Feature Modules]
    M --> JPA[Repository / JPA]
    JPA --> DB[(PostgreSQL)]
    M -. Phase 2 .-> REDIS[(Redis)]
    M --> IMG[Image Storage]
```

ใช้ package-by-feature โดยภายในแต่ละ module มี Controller, Service, Repository, Entity, DTO, Mapper; transaction อยู่ใน service layer. Access token อายุสั้นเก็บใน memory, refresh token อยู่ใน HttpOnly Secure cookie ใน production พร้อม CSRF protection และ rotation; ตรวจ ownership เพิ่มจาก role เสมอ

## 9. Database Design (Conceptual)

| Module | Tables |
|---|---|
| Auth | users, roles, refresh_tokens |
| Product | products, categories, product_variants |
| Customization | option_groups, option_values, product_option_groups |
| Cart | carts, cart_items, cart_item_options |
| Order | orders, order_items, order_item_options, order_status_history |
| Payment | payments, refunds |
| Inventory | ingredients, recipes, recipe_items, inventory_transactions, inventory_reservations |
| Loyalty | loyalty_accounts, point_transactions |
| Promotion | coupons, coupon_usages |
| Notification | notifications |
| Audit | audit_logs |

```mermaid
erDiagram
    ROLES ||--o{ USERS : assigns
    USERS ||--o{ ORDERS : places
    USERS ||--o{ CARTS : owns
    CATEGORIES ||--o{ PRODUCTS : contains
    PRODUCTS ||--o{ PRODUCT_VARIANTS : has
    CARTS ||--o{ CART_ITEMS : contains
    ORDERS ||--|{ ORDER_ITEMS : contains
    ORDERS ||--o{ PAYMENTS : has
    ORDERS ||--o{ ORDER_STATUS_HISTORY : tracks
    PRODUCT_VARIANTS ||--o{ RECIPE_ITEMS : requires
    INGREDIENTS ||--o{ RECIPE_ITEMS : uses
    INGREDIENTS ||--o{ INVENTORY_TRANSACTIONS : tracks
    ORDERS ||--o{ INVENTORY_RESERVATIONS : reserves
    INGREDIENTS ||--o{ INVENTORY_RESERVATIONS : allocated
```

ERD เป็น conceptual subset; physical ERD ต้องเพิ่ม recipes, options, FK, indexes, unique constraints, units, snapshot และ precision ก่อนเขียน migration. ใช้ NUMERIC(12,2) สำหรับราคา, NUMERIC ที่เหมาะสมสำหรับปริมาณ, UTC timestamps, แปลงเวลาแสดงผลเป็น Bangkok.

## 10. Order & Inventory Workflow

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT
    PENDING_PAYMENT --> CONFIRMED: payment accepted
    PENDING_PAYMENT --> CANCELLED: cancel / expire
    CONFIRMED --> PREPARING: consume reservation
    CONFIRMED --> CANCELLED: approved cancellation
    PREPARING --> READY_FOR_PICKUP
    READY_FOR_PICKUP --> COMPLETED
    COMPLETED --> [*]
    CANCELLED --> [*]
```

Checkout: validate cart → calculate price and recipe → lock ingredient rows in stable order → check available stock → reserve → create order and snapshot → commit. Mock payment confirms order in separate idempotent transaction. When preparing, decrement on_hand and reserved together. Cancellation releases reservation once; paid cancellation records refund separately. External payment must not be called while holding DB locks.

## 11. API Design (Draft)

Base URL `/api/v1`; JSON; paginated lists; error body contains code, message, fieldErrors, traceId. HTTP 400 validation, 401 unauthenticated, 403 forbidden, 404 missing, 409 conflict, 429 rate limit.

| Method | Endpoint | Role |
|---|---|---|
| POST | /auth/register, /auth/login, /auth/refresh, /auth/logout | Public / session |
| GET | /products, /products/{id}, /categories | Public |
| GET | /cart | Customer |
| POST | /cart/items | Customer |
| PATCH / DELETE | /cart/items/{id} | Customer |
| POST | /orders | Customer; Idempotency-Key |
| GET | /orders, /orders/{id} | Customer own / authorized staff |
| POST | /orders/{id}/cancel | Customer own / authorized staff |
| POST | /orders/{id}/payments/mock | Customer own; mock only |
| GET | /staff/orders | Barista/Admin |
| PATCH | /staff/orders/{id}/status | Barista/Admin |
| POST | /admin/products | Admin |
| PATCH | /admin/products/{id} | Admin |
| GET / POST | /admin/ingredients | Admin |
| POST | /admin/inventory/adjustments | Admin |
| GET | /owner/reports/sales | Owner |
| GET | /owner/audit-logs | Owner |

Example POST /orders request (price computed on server):
```json
{"pickupType":"ASAP","cartId":"uuid","note":""}
```
Example response:
```json
{"orderId":"uuid","orderNumber":"BS-000001","status":"PENDING_PAYMENT","total":115.00,"currency":"THB"}
```

## 12. UI/UX Design Specification

### 12.1 Visual direction

**Modern Specialty Coffee / Warm Minimalism** — อบอุ่น พรีเมียม เรียบง่าย ใช้ภาพกาแฟจริง โทนครีม น้ำตาลเข้ม เขียวมะกอก เน้นการสั่งซื้อรวดเร็ว ไม่ใช้ gradient หรือ animation มากเกินไป. ฝั่ง staff เน้นความชัดเจนและข้อมูลมากกว่าความสวยแบบ landing page.

### 12.2 Design tokens

| Token | Value | Usage |
|---|---|---|
| Primary | #3E2723 | Primary CTA / header |
| Background | #F8F4ED | Main canvas |
| Surface | #FFFFFF | Cards / forms |
| Accent | #65734B | Secondary actions / highlights |
| Text | #241C18 | Main text |
| Muted text | #6B625B | Metadata |
| Border | #DED6CC | Dividers / inputs |
| Success | #166534 | Completed |
| Warning | #92400E | Pending / low stock |
| Error | #B91C1C | Error / cancellation |
| Font | Noto Sans Thai + Inter | Thai/English body |
| Display font | Playfair Display (Latin only) | Hero headline |
| Radius | 8/12/16/24 px | Inputs/cards/modal/hero |
| Spacing | 4, 8, 12, 16, 24, 32, 48, 64 px | Consistent spacing |
| Container | 1280 px max | Desktop |

Use 12-column desktop, 8-column tablet, 4-column mobile grid. Body 16px, metadata 14px, hero 48–64px desktop / 32–40px mobile. Touch targets ≥44px. Check contrast of actual foreground/background combinations; status must have text/icons, not color alone.

### 12.3 Sitemap & navigation

```text
Customer Website
├── Home /
├── Menu /menu
│   └── Product /menu/:id
├── About /about
├── Cart /cart
├── Checkout /checkout
├── Order Tracking /orders/:id
├── Login /login · Register /register
└── Account /account
    ├── Profile
    ├── Order History
    └── Rewards (P2)
Staff Portal /staff
├── Order Queue
└── Order Detail
Admin Portal /admin
├── Products & Categories
├── Recipes & Ingredients
├── Stock Movements
├── Promotions (P2)
└── Orders
Owner Portal /owner
├── Sales Dashboard
├── Reports
├── Staff & Permissions
└── Audit Logs
```

Desktop customer nav: logo / Home / Menu / About / Account / Cart count. Mobile: compact header and bottom navigation (Home, Menu, Orders, Account); cart button visible on menu and sticky checkout bar. Staff desktop sidebar + top bar; mobile sidebar drawer.

### 12.4 Page specification

| Page | Layout and components | Behavior |
|---|---|---|
| Home | Hero split text/photo, primary Order Now CTA, featured products, categories, store info, footer | CTA to menu; featured cards link detail |
| Menu | Search, category chips, 3–4 column product grid desktop, 2 mobile | Filters, pagination, unavailable badges |
| Product | Photo left, configuration right; mobile stacked | Size radio, sweetness, milk, extras, quantity, live estimated total, Add to Cart |
| Cart | Item list left, sticky summary right | Edit options, remove, coupon P2; server reprices on checkout |
| Checkout | Pickup details, order summary, mock payment | Disable repeated submit; handle price change/stock conflict |
| Tracking | Order ID, status timeline, pickup information, item summary | Polling initially; show cancellation only when eligible |
| Account | Profile and history cards | Empty state, pagination, rewards P2 |
| Login/Register | Centered compact form, inline validation | Show/hide password, generic login error |
| Barista Queue | Kanban columns Confirmed / Preparing / Ready | Explicit action buttons, no arbitrary drag transitions, queue age |
| Admin Products | Table, search, category filters, create/edit drawer | Image preview, variant pricing, availability |
| Admin Inventory | Stock KPIs, ingredients table, ledger, recipe editor | Low-stock flag, adjustment reason, units |
| Owner Dashboard | Date filter, KPI cards, sales line chart, top menus, stock warnings | Report filters, CSV P2, distinguish gross revenue and estimated margin |
| Audit/Staff | Filterable tables, role editor | Confirm sensitive changes; audit read-only |

### 12.5 Low-fidelity wireframes (desktop)

**Home**
```text
+--------------------------------------------------------------+
| BREWSPACE       Home  Menu  About       Account   Cart (0)   |
+--------------------------------------------------------------+
| Freshly brewed,              |                               |
| made for your day.           |      Large coffee photo       |
| [ Order Now ] [ View Menu ]  |                               |
+--------------------------------------------------------------+
| Explore our menu:  Espresso | Latte | Tea | Bakery           |
| [ Photo / Name / ฿ ] [ Photo / Name / ฿ ] [ Photo / Name / ฿ ]|
+--------------------------------------------------------------+
| Visit our store                 Hours / Address / Contact    |
+--------------------------------------------------------------+
```

**Menu & product customization**
```text
+--------------------------------------------------------------+
| Our Menu                           [ Search drinks... ]      |
| [All] [Coffee] [Non-coffee] [Bakery]                          |
| [Photo]        [Photo]        [Photo]        [Photo]         |
| Iced Latte     Americano      Matcha         Mocha           |
| ฿85 [View]     ฿65 [View]      ฿95 [View]      ฿90 [View]      |
+--------------------------------------------------------------+
| Product detail:              | Size: (S) (M) (L)             |
| [ Large product image ]      | Sweetness: 0 / 25 / 50 / 100% |
|                              | Milk / Extra shot / Quantity  |
|                              | ฿115 [ Add to cart ]          |
+--------------------------------------------------------------+
```

**Barista / Admin**
```text
+--------------------------------------------------------------+
| BREWSPACE STAFF                  Search        Staff Profile |
+------------+-------------------------------------------------+
| Overview   | Confirmed (3) | Preparing (2) | Ready (1)       |
| Orders     | [BS-001]      | [BS-004]       | [BS-006]       |
| Products   | 2 Iced Latte  | 1 Matcha       | 1 Americano    |
| Inventory  | 50% sweet     | Oat milk       | [Complete]     |
| Reports    | [Start]       | [Mark Ready]  |                |
+------------+-------------------------------------------------+
```

**Mobile checkout**
```text
+--------------------------+
| < Back       Checkout    |
| Pickup at BrewSpace      |
| ASAP                     |
| Order summary            |
| Iced Latte x2      ฿170  |
| Extra shot          ฿30  |
| Total              ฿200  |
| Mock payment             |
| [ Confirm & Pay ฿200 ]   |
+--------------------------+
```

### 12.6 Reusable components & states

- Button: primary, secondary, ghost, destructive; default, hover, focus, disabled, loading.
- ProductCard: image ratio 4:3, name, short description, price, availability, CTA.
- OptionGroup: required/optional, single/multi selection, price delta, validation.
- QuantityStepper, PriceSummary, CartItem, StatusBadge, OrderTimeline, OrderCard.
- Staff: DataTable, Pagination, FilterBar, KPI Card, Chart, ConfirmationDialog, StockAdjustmentForm.
- All async screens: loading skeleton, empty, error with retry, success, stale data/conflict. Forms preserve user input on recoverable errors. Use aria-live for cart updates; dialogs trap focus and return it on close.
- Product images use optimized WebP/AVIF with alt text; no text embedded in image. Avoid mock brand logos or unlicensed assets.

### 12.7 Figma handoff plan

Create pages `00 Foundations`, `01 Components`, `02 Customer Desktop`, `03 Customer Mobile`, `04 Staff & Admin`, `05 Owner`, `06 Prototype`. Frame sizes: desktop 1440×900, tablet 768×1024, mobile 390×844. Use Auto Layout, variables for tokens, component variants, semantic names and interactive checkout prototype. Wireframes here are text specifications, not an actual Figma file.

## 13. Repository Structure

```text
brewspace/
├── backend/
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/brewspace/
│       │   ├── auth/ user/ security/ config/ common/
│       │   ├── product/ cart/ order/ payment/
│       │   └── inventory/ loyalty/ promotion/ report/ notification/ audit/
│       ├── main/resources/db/migration/
│       └── test/
├── frontend/src/
│   ├── app/ components/ features/ pages/ lib/ styles/
├── docs/requirements/ architecture/ database/ api/ ui/ testing/
├── docker-compose.yml
├── .github/workflows/ci.yml
├── .env.example
└── README.md
```

## 14. Development Roadmap (8 weeks, proposed)

| Week | Work | Deliverable |
|---|---|---|
| 1 | Confirm BR/SRA/FR/NFR, business rules, use cases | SRS and RTM |
| 2 | ERD, API contract, Figma wireframes, bootstrap Spring | Migration, OpenAPI, design system |
| 3 | Auth/RBAC, product CRUD, menu UI | Login and product catalog |
| 4 | Cart, pricing, order state machine, mock payment | End-to-end checkout |
| 5 | Recipes, stock reservation, concurrent checkout | Inventory tests |
| 6 | Staff UI, owner reports, audit | Operational dashboard |
| 7 | Security, integration, accessibility, E2E | Test evidence and bug fixes |
| 8 | Deployment, demo data, README, optional enhancements | MVP release |

Phase 2 after MVP: rewards, coupon, email reset/verification, real-time notifications, bilingual UI, refunds automation, detailed margin reporting. Phase 3: production gateway, delivery, branches. Do not promise all enhancements within eight weeks.

## 15. Testing & Acceptance Criteria

| ID | Scenario | Expected |
|---|---|---|
| TC-01 | Valid cart and mock payment | One confirmed order, correct total |
| TC-02 | Valid status updates | Customer sees current status |
| TC-03 | Customized drink | Snapshot retains exact options |
| TC-04 | Repeat completion (P2) | Points granted once |
| TC-05 | Inventory receive/consume | Ledger matches balances |
| TC-06 | Two customers compete for last stock | Only feasible reservation succeeds; no negative stock |
| TC-07 | Completed orders across dates | Report matches defined sales basis |
| TC-08 | Invalid status transition | 409, no state mutation |
| TC-09 | Tampered client price | Server ignores untrusted total |
| TC-10 | Customer reads another order | Denied without leaking data |
| TC-11 | Repeated checkout/payment key | No duplicate order or transaction |
| TC-12 | Expired unpaid order | Reservation released once |
| TC-13 | Mobile 360px checkout | No unintended overflow; usable controls |
| TC-14 | DB failure during checkout | Rollback order and stock reservation |
| TC-15 | Keyboard-only navigation | Visible focus and operable controls |

Definition of Done: code reviewed, tests pass, migration tested on clean DB, API documented, responsive/error states checked, no secrets committed, requirement linked to test. Report sales basis: completed paid orders less recorded refunds, Bangkok reporting dates; distinguish estimated ingredient margin from net profit.

## 16. Decisions pending before implementation

- [ ] Confirm brand name, logo, real product catalogue, store hours and pickup policy.
- [ ] Confirm scope and prioritize MVP requirements.
- [ ] Finalize recipe units, add-on ingredient effects, cancellation/refund policy.
- [ ] Define owner/admin permissions in detailed RBAC matrix.
- [ ] Expand RTM to every FR/NFR; create use case specifications and physical ERD.
- [ ] Finalize API contracts and Figma prototype before parallel implementation.
- [ ] Select stable dependency versions and deployment environment.

This document is a proposed plan, not a completed implementation or verified business outcome.
