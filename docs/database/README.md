# ฐานข้อมูล BrewSpace ในเครื่อง

## เริ่ม PostgreSQL 16 แยกจากฐานเดิม

ใช้ PowerShell จากรากโครงการ เปิด Docker Desktop และกำหนด BREWSPACE_LOCAL_PASSWORD จากภายนอกโครงการก่อน ใช้ค่าเดิมเมื่อเปิด volume เดิม ห้ามใส่ค่าจริงในไฟล์ ตัวอย่างนี้ใช้บัญชีเจ้าของฐานสำหรับพัฒนาในเครื่องเท่านั้น

```powershell
docker compose -f docs/database/compose.yaml up -d --wait
$env:SPRING_DATASOURCE_URL = 'jdbc:postgresql://127.0.0.1:55432/brewspace'
$env:SPRING_DATASOURCE_USERNAME = 'brewspace'
$env:SPRING_DATASOURCE_PASSWORD = $env:BREWSPACE_LOCAL_PASSWORD
mvn -f backend/pom.xml spring-boot:run
```

เริ่ม Backend จาก source เพื่อรวม migration ล่าสุด หากใช้ JAR เก่าจากรากโครงการให้เพิ่ม argument `--spring.flyway.locations=filesystem:backend/src/main/resources/db/migration` และเปลี่ยนพอร์ตด้วย `--server.port=58870` ถ้า 8080 ถูกใช้

เปิดอีกหน้าต่างหลัง Flyway สำเร็จ คำสั่งตรวจชุดนี้ใช้ฐานตัวอย่างใหม่เท่านั้น ข้อมูลทดสอบ rollback แต่เลข sequence อาจข้ามได้

```powershell
Get-Content -Raw docs/database/verify.sql | docker compose -f docs/database/compose.yaml exec -T postgres psql -X -U brewspace -d brewspace
```

คาดว่าเห็น 30 ตารางธุรกิจและ ROLLBACK พร้อม exit code 0 สำหรับ PostgreSQL ในเครื่องใช้ `psql -X -h 127.0.0.1 -p 55432 -U brewspace -d brewspace -f docs/database/verify.sql` โดยปรับพอร์ตและบัญชีให้ตรงกับฐานทดสอบ เมื่อเลิกใช้ให้หยุด Backend แล้วรัน `docker compose -f docs/database/compose.yaml stop` ข้อมูลยังอยู่ใน volume

## โครงสร้างและการเขียนข้อมูล

| รุ่น | ตาราง |
|---|---|
| V1 | products |
| V2 บัญชี | users, roles, user_roles, refresh_tokens |
| V2 เมนู | categories, product_variants, option_groups, option_values, product_option_groups |
| V2 ตะกร้า | carts, cart_items, cart_item_options |
| V2 ออเดอร์ | orders, order_items, order_item_options, order_status_history, payments, refunds |
| V3 | ingredients, recipes, recipe_items, inventory_reservations, inventory_transactions |
| V4 | loyalty_accounts, point_transactions, coupons, coupon_usages, notifications, audit_logs |
| V5 | จัดเมนูตัวอย่างเข้าหมวดกาแฟ ชา และเบเกอรี และป้องกัน TRUNCATE ตารางประวัติ |
| V6 | ตรวจยอด PAID ด้วย FK จาก payments(order_id,paid_amount) ไป orders(id,total) |

V5 คง checksum ของ V1–V4 และคงหมวดที่กำหนดไว้แล้วสำหรับสินค้าตัวอย่าง ใช้ `verify.sql` หลัง Flyway ครบ V6 ส่วน `brewspace.sql` รวม V1–V6 สำหรับใช้กับ psql บนฐานว่างแยกต่างหาก

- V2 คัดลอกราคาและสถานะสินค้าเดิมเป็นตัวเลือกปกติครั้งเดียว API เดิมยังอ่าน products ตามสัญญา การแก้ราคาในอนาคตต้องตกลงวิธีซิงก์กับตัวเลือกปกติ สินค้าใหม่ต้องเพิ่มตัวเลือกเอง
- ใช้ UUID, timestamptz และราคา THB สองตำแหน่ง แสดงเวลาตาม Asia/Bangkok ราคา products คง numeric(10,2) ส่วนยอดอื่นใช้ numeric(12,2) ปริมาณใช้หน่วยฐานเดียวต่อวัตถุดิบและทศนิยม 4 ตำแหน่ง
- Checkout ให้ service ตรวจสิทธิ์ สถานะ ราคา ตัวเลือกและยอดรวม ล็อก ingredients ตาม id เรียงขึ้น สร้าง orders พร้อม expires_at และ snapshot รายการ รวมสูตรเป็น JSON array แล้วจองยอดรวมต่อวัตถุดิบใน transaction เดียว บันทึกประวัติทุกครั้งที่เปลี่ยนสถานะ
- รับของผ่าน INSERT inventory_transactions ชนิด RECEIVE หรือ ADJUST ที่มีเหตุผล จองด้วย INSERT inventory_reservations แล้ว UPDATE จาก RESERVED เป็น CONSUMED ตอนเริ่มทำ หรือ RELEASED ตอนยกเลิก/หมดเวลา trigger จะลง ledger และแก้ยอดเอง ห้ามหักซ้ำที่ service
- ตรวจการชำระล่าช้าและยอดคืนสะสมภายใต้ lock ฝั่ง service ให้เครดิตแต้มผ่าน point_transactions เท่านั้น การใช้คูปองบันทึกผ่าน coupon_usages โดย service ตรวจเงื่อนไขส่วนลดและบันทึกยอดจริงใน orders
- ข้อเสนอที่ใช้ใน schema นี้คือหนึ่งตะกร้าต่อสมาชิก หนึ่งคูปองแบบลดจำนวนเงินต่อออเดอร์ ไม่มีการคืนโควตาอัตโนมัติเมื่อยกเลิก และรองรับหลายบทบาทต่อคน ยังต้องยืนยันนโยบายก่อนเปิดใช้จริง
- หลีกเลี่ยงข้อมูลลับใน audit_logs เก็บเฉพาะ hash ใน refresh_tokens บัญชีแอปจริงควรแยกจากเจ้าของ schema และห้ามแก้ยอดสะสมหรือ TRUNCATE ประวัติโดยตรง

## ตรวจ SQL บน PostgreSQL

จากรากโครงการ ใช้ฐานทดสอบในเครื่องที่สร้างไว้และบัญชีที่สร้างตารางชั่วคราวได้ เปลี่ยนชื่อฐานและพอร์ตให้ตรงกับเครื่อง

```powershell
$env:PGCLIENTENCODING = 'UTF8'
psql -X -h 127.0.0.1 -p 5432 -d brewspace_test -f docs/database/check.sql
$LASTEXITCODE
```

สคริปต์อ่าน V1 โดยตรงใน schema ชั่วคราว ตรวจ 6 แถว ชาพีช 72.50 บาท UUID ที่ไม่มี แถวสุดท้ายที่หมด ราคาเป็นลบ UUID ซ้ำ ชื่อว่าง และสถานะ null ต้องจบด้วย ROLLBACK และ exit code 0 เมื่อผิดพลาด psql จะหยุดและปิด transaction

ดู EXPLAIN ของหน้าที่สองขนาด 2 และการค้นด้วย UUID ตารางเล็กอาจใช้ sequential scan ได้ ให้เทียบจำนวนแถวและ buffers กับข้อมูลขนาดจริงก่อนเพิ่ม index ปัจจุบันใช้ B-tree จาก PK รองรับการค้นและ ORDER BY id ถ้า Backend เรียงตามชื่อควรใช้ id ตัดสินกรณีชื่อซ้ำ

## ตรวจ Flyway และ API ร่วมกับ Backend

1. ชี้ Spring Boot ไปยังฐานทดสอบว่างในเครื่อง เปิด Flyway และใช้ Hibernate validate เริ่ม Backend ตามคู่มือทีม ให้ Flyway ทำ DDL และ INSERT ใน transaction เดียว ห้ามนำ V1 ไปรันเองใน schema ของแอปก่อน
2. ตรวจด้วย SQL ด้านล่างก่อนและหลังเริ่ม Backend ซ้ำ ต้องได้ V1 สำเร็จหนึ่งครั้ง 6 รายการ พร้อมขาย 5 รายการ

```sql
SELECT version, success, checksum FROM flyway_schema_history WHERE version = '1';
SELECT count(*), count(*) FILTER (WHERE available) FROM products;
```

3. เมื่อ API พร้อม ทดสอบใน PowerShell

```powershell
$url = 'http://localhost:8080/api/v1/products'
Invoke-RestMethod "$($url)?page=0&size=20" | ConvertTo-Json -Depth 4
Invoke-RestMethod "$url/b0ea0000-0000-4000-8000-000000000005"
curl.exe -i "$url/00000000-0000-0000-0000-000000000000"
```

คาดว่า page 0, size 20, totalElements 6 รวมครัวซองต์ที่ available=false และรายละเอียดชาพีชตรงกับรายการ ราคาเป็นตัวเลข 72.5 คำขอสุดท้ายต้องได้ 404 พร้อม code, message, fieldErrors, traceId

ข้อมูลใน V1 เป็นตัวอย่างและจะเข้าไปทุกฐานที่ใช้ migration นี้ หลังใช้แล้วให้แก้ผ่าน migration รุ่นถัดไปเพื่อรักษา checksum

### ตรวจ V6
ก่อนอัปเกรด ตรวจรายการที่ทำให้ migration ล้มเหลวด้วย
```sql
SELECT p.id FROM payments p JOIN orders o ON o.id=p.order_id
WHERE p.status='PAID' AND p.amount<>o.total;
```
paid_amount คำนวณเฉพาะ PAID จึงเก็บยอดต่างใน RECONCILIATION ได้ และแก้ total ให้ต่างจากยอดที่ชำระแล้วไม่ได้
ใช้ psql -X -v ON_ERROR_STOP=1 -f docs/database/verify.sql บนฐานทดสอบใหม่หลัง Flyway หรือ brewspace.sql เท่านั้น
ตรวจสินค้าแบบย่อยซ้ำ คีย์ checkout และ payment ซ้ำ จองซ้ำ จองเกิน ลดต่ำกว่ายอดจอง สต็อกติดลบ และยอดชำระผิด แล้ว ROLLBACK