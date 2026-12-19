# Backend Architect — เมนูรอบแรก

## ข้อกำหนด
รองรับ BR-001, BR-009, SRA-002, FR-009 และส่วนแสดงสถานะของ FR-017 เฉพาะการอ่านเมนูสาธารณะ ยังไม่คำนวณสต็อกหรือรับคำสั่งซื้อ
- GET /api/v1/products?page=0&size=20 ส่ง content, page, size, totalElements
- GET /api/v1/products/{id} ส่ง id UUID, name, description, price ตัวเลขบาท, available boolean
- เมื่อไม่พบส่ง 404 พร้อม code, message, fieldErrors, traceId

## ลำดับและการส่งต่อ
1. ตั้ง Java 21, Maven, Spring Boot และรับตาราง products จาก Flyway V1 ของ Database Optimizer (NFR-014, 028)
2. จำกัดสิทธิ์ อ่านผ่าน Controller → Service → JPA และแยก DTO (NFR-004, 008, 010, 013, 022–024)
3. ส่งสัญญาและวิธีรันพอร์ต 8080 ให้ Frontend และ API Tester ส่งผลทดสอบให้ Reviewer
4. ตรวจ Guest เปิดรายการและรายละเอียดตรงกัน ราคาเศษสตางค์ถูกต้อง หน้าว่างยังมีจำนวนรวม UUID ผิดหรือหน้าผิดได้ 400 ไม่พบได้ 404 เขียนไม่ได้ ตรวจ PostgreSQL แยกเมื่อมีฐานทดสอบ

## ข้อเสนอที่รอยืนยัน
เรียงตาม id แสดงสินค้าที่ไม่พร้อมขายด้วย จำกัด size 1–100 และใช้ fieldErrors เป็น object ตามชื่อช่อง ให้ทีมยืนยันลำดับแสดงจริงและเพดานต่อหน้า
