# BrewSpace Catalog

ใช้ JDK 21 และ Maven 3.9 จากโฟลเดอร์ backend

บน Windows ใช้ `./mvnw.cmd test` และ `./mvnw.cmd spring-boot:run` บน Linux หรือ macOS ใช้ `sh ./mvnw test` และ `sh ./mvnw spring-boot:run` ตัว wrapper ดาวน์โหลด Maven 3.9.16 เมื่อยังไม่มีในแคช

## เปิดเว็บและฐานข้อมูลบน Windows

จากโฟลเดอร์หลัก เปิด `View-Web.cmd` แล้วเข้า URL ที่แสดงหลังข้อความ `Brewshop ready at` ปกติจะเป็น http://127.0.0.1:5175 ถ้าพอร์ตนี้ถูกใช้อยู่ ระบบจะเลือกพอร์ตถัดไป พิมพ์ `q` แล้วกด Enter เพื่อหยุดระบบ

ใน PowerShell ใช้ `npm.cmd run dev` หรือ `npm.cmd start` จากโฟลเดอร์หลักหรือ `frontend` เพื่อเปิดทั้งระบบ ถ้าต้องการเปิดเฉพาะ Vite ให้ใช้ `npm.cmd run dev:frontend` จากโฟลเดอร์ `frontend`

เครื่องต้องมี Node.js, Java 21 ขึ้นไป, PostgreSQL 16 และติดตั้งแพ็กเกจใน `frontend` แล้ว ถ้า PostgreSQL อยู่คนละตำแหน่ง ให้ตั้ง `BREWSHOP_PG_BIN` เป็นโฟลเดอร์ `bin` ของ PostgreSQL ถ้ายังไม่มีไฟล์ JAR หรือเพิ่งแก้ Backend ให้รัน `mvnw.cmd package` จากโฟลเดอร์ `backend` ก่อนเปิดเว็บ

ครั้งแรก Flyway จะสร้างตารางและนำเข้าเมนู วัตถุดิบ สต็อกตั้งต้น และบัญชีพนักงานตัวอย่าง เก็บฐานข้อมูลและรูปที่อัปโหลดไว้ใน `.brewshop-data` ที่โฟลเดอร์หลัก ใช้ข้อมูลชุดเดิมเมื่อเปิดครั้งถัดไป สามารถสมัครบัญชีลูกค้าและบันทึกข้อมูลใหม่จากเว็บได้ ระบบนี้เปิดเฉพาะในเครื่องและใช้การชำระเงินจำลอง

## API สำหรับการสั่งซื้อ

- สมัครและเข้าสู่ระบบผ่าน `POST /api/v1/auth/register` และ `/auth/login` ด้วย email และ password เพิ่ม displayName ตอนสมัคร ผลตอบกลับมี user พร้อม id, email, displayName และ roles
- ส่ง `Authorization: Bearer <accessToken>` กับ endpoint ที่ต้องเข้าสู่ระบบ รวมถึง GET/PATCH `/users/me` เบราว์เซอร์ใช้ HttpOnly cookie เพื่อเรียก `POST /auth/refresh` และ `/auth/logout` ได้โดยไม่ส่ง body ส่วน API client ส่ง refreshToken ใน body ได้ ระบบเก็บเฉพาะค่าแฮชของ opaque token ในฐานข้อมูล
- เปิด `GET /cart` เพิ่มรายการผ่าน `POST /cart/items` ด้วย productId, quantity และ variantId หรือ optionIds ตามต้องการ แก้จำนวนหรือลบด้วย PATCH หรือ DELETE ที่ `/cart/items/{id}`
- ส่ง `POST /orders` พร้อม Idempotency-Key และ body ที่มี cartId, pickupType เป็น ASAP และ note ตามต้องการ ราคาและสต็อกคำนวณที่เซิร์ฟเวอร์ ใช้ `POST /orders/{id}/payments/mock` พร้อม Idempotency-Key เพื่อชำระจำลอง
- BARISTA และ ADMIN ใช้ `GET /staff/orders` และ `PATCH /staff/orders/{id}/status` ตามลำดับ PREPARING (ตัดยอดวัตถุดิบที่สำรองไว้), READY_FOR_PICKUP, COMPLETED
- รายการ orders, staff orders และ audit logs ใช้ page เริ่มที่ 0 และ size 1–100 พร้อม content และ totalElements คิวพนักงานรับตัวกรอง status ส่วนรายงานยอดขายแบ่งหน้าเฉพาะ topMenus ยอดรวมยังครอบคลุมช่วงวันที่ทั้งหมด และค่าเริ่มต้นคือ 30 วันล่าสุดตามเวลาไทย
- ADMIN จัดการสินค้าและวัตถุดิบผ่าน `/admin/products`, `/admin/ingredients` และ `/admin/inventory/adjustments` ส่วน OWNER ใช้ `/owner/reports/sales?from=YYYY-MM-DD&to=YYYY-MM-DD` และ `/owner/audit-logs` บัญชีสมัครเองได้เฉพาะ CUSTOMER

- `mvn test` เปิด HTTP บนพอร์ตสุ่ม ใช้ H2 ในหน่วยความจำ ปิด Flyway เฉพาะชุดทดสอบนี้
- สำหรับการทดสอบร่วม ให้ใช้ PostgreSQL ในเครื่องและฐานว่างเฉพาะทดสอบ ค่าเริ่มต้นคือ `jdbc:postgresql://localhost:5432/brewspace` ตั้ง SPRING_DATASOURCE_URL และ SPRING_DATASOURCE_USERNAME ตามเครื่อง ใช้การจัดการรหัสผ่านภายนอกรีโป
- `mvn spring-boot:run` เรียก Flyway จาก db/migration แล้วให้ Hibernate ตรวจ schema ใช้ http://127.0.0.1:8080 เป็นปลายทาง proxy
- เมื่อเซิร์ฟเวอร์พร้อม ใช้ `node --test ../tests/api/catalog.test.mjs` ตรวจ API จริง

สัญญาอยู่ใน [openapi.yaml](openapi.yaml) รายการเรียง id รวมสินค้าที่ไม่พร้อมขาย หน้าที่เกินช่วงคืน content ว่างพร้อมยอดรวมเดิม ค่า page × size ต้องไม่เกิน 2147483647 ตามข้อจำกัด offset ของ JPA
