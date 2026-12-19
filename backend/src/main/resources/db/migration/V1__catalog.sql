CREATE TABLE products (
    id uuid PRIMARY KEY,
    name varchar NOT NULL,
    description text NOT NULL,
    price numeric(10,2) NOT NULL,
    available boolean NOT NULL,
    CONSTRAINT products_name_nonblank CHECK (name ~ '[^[:space:]]'),
    CONSTRAINT products_price_valid CHECK (price >= 0 AND price <> 'NaN'::numeric)
);

INSERT INTO products (id, name, description, price, available) VALUES
    ('b0ea0000-0000-4000-8000-000000000001', 'ลาเต้เย็น', 'เอสเปรสโซผสมนมสด รสนุ่ม หอมกลิ่นถั่วคั่ว', 85.00, true),
    ('b0ea0000-0000-4000-8000-000000000002', 'อเมริกาโนเย็น', 'กาแฟดำคั่วกลาง เติมน้ำเย็นให้ดื่มง่าย', 65.00, true),
    ('b0ea0000-0000-4000-8000-000000000003', 'มัทฉะลาเต้', 'มัทฉะตีสดกับนมเย็น หอมชาและหวานอ่อน ๆ', 95.00, true),
    ('b0ea0000-0000-4000-8000-000000000004', 'มอคค่าเย็น', 'กาแฟเข้มกับดาร์กช็อกโกแลตและนมสด', 90.00, true),
    ('b0ea0000-0000-4000-8000-000000000005', 'ชาพีช', 'ชาดำชงเย็นผสมน้ำพีช รสเปรี้ยวอมหวาน', 72.50, true),
    ('b0ea0000-0000-4000-8000-000000000006', 'ครัวซองต์เนยสด', 'แป้งอบกรอบเป็นชั้น หอมเนยสด', 75.00, false);
