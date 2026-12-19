-- UUIDs remain the internal keys. Sequence-backed fallback also covers future admin products.
CREATE SEQUENCE catalog_sku_seq;
ALTER TABLE products ADD COLUMN sku text, ADD COLUMN ingredients text, ADD COLUMN allergens text;
INSERT INTO categories(name) VALUES ('อื่น ๆ') ON CONFLICT(name) DO NOTHING;

INSERT INTO products(id,name,description,price,available,category_id) SELECT
  ('b0ea0000-0000-4000-8000-'||s.suffix)::uuid,s.name,s.description,s.price,true,c.id
FROM (VALUES
  ('000000000007','ชาไทยเย็น','ชาไทยชงเข้ม หอมชา รสนุ่มจากนม',65,'ชา'),
  ('000000000008','ชามะนาว','ชาดำเย็นกับน้ำมะนาว รสเปรี้ยวสดชื่น',60,'ชา'),
  ('000000000009','โกโก้เย็น','โกโก้เข้มข้นกับนมสด หอมขมอ่อน ๆ',75,'อื่น ๆ')
) s(suffix,name,description,price,category) JOIN categories c ON c.name=s.category;
UPDATE products p SET sku=s.sku,ingredients=s.ingredients,allergens=s.allergens,
 image_url=coalesce(s.photo,p.image_url)
FROM (VALUES
 ('001','CF001','เอสเปรสโซ นมสด น้ำแข็ง','มีนม',NULL),
 ('002','CF002','เอสเปรสโซ น้ำ น้ำแข็ง',NULL,NULL),
 ('003','TE001','ผงมัทฉะ นมสด น้ำแข็ง','มีนม','/images/matcha.jpg'),
 ('004','CF003','เอสเปรสโซ ดาร์กช็อกโกแลต นมสด น้ำแข็ง','มีนม',NULL),
 ('005','TE002','ชาดำ น้ำพีช น้ำแข็ง',NULL,NULL),
 ('006','OT001','แป้งสาลี เนย','มีข้าวสาลีและนม',NULL),
 ('007','TE003','ชาไทย นมข้นหวาน นมสด น้ำแข็ง','มีนม','/images/thai-tea.jpg'),
 ('008','TE004','ชาดำ น้ำมะนาว น้ำเชื่อม น้ำแข็ง',NULL,'/images/lemon-tea.jpg'),
 ('009','OT002','ผงโกโก้ นมสด น้ำเชื่อม น้ำแข็ง','มีนม',NULL)
) s(suffix,sku,ingredients,allergens,photo)
WHERE p.id=('b0ea0000-0000-4000-8000-000000000'||s.suffix)::uuid;
UPDATE products SET category_id=(SELECT id FROM categories WHERE name='อื่น ๆ') WHERE sku='OT001';
ALTER TABLE products ALTER COLUMN sku SET DEFAULT ('PR'||nextval('catalog_sku_seq')::text);
UPDATE products SET sku=DEFAULT WHERE sku IS NULL;
ALTER TABLE products ALTER COLUMN sku SET NOT NULL, ADD CONSTRAINT product_sku_unique UNIQUE(sku),
 ADD CONSTRAINT product_sku_format CHECK (sku ~ '^[A-Z]{2}[0-9]+$');

-- Reuse the original standard variant ID to preserve old carts and recipe links.
UPDATE product_variants v SET name='ปกติ 450 มล.' FROM products p
WHERE p.id=v.product_id AND p.sku IN ('CF001','CF002','CF003','TE001','TE002') AND v.name='ปกติ'
AND NOT EXISTS(SELECT 1 FROM product_variants other WHERE other.product_id=p.id AND other.name='ปกติ 450 มล.');
INSERT INTO product_variants(product_id,name,price,available)
SELECT p.id,s.name,p.price+s.extra,p.available FROM products p
CROSS JOIN (VALUES ('ปกติ 450 มล.',0),('ใหญ่ 650 มล.',15)) s(name,extra)
WHERE p.sku IN ('CF001','CF002','CF003','TE001','TE002','TE003','TE004','OT002')
ON CONFLICT(product_id,name) DO NOTHING;

INSERT INTO option_groups(name,min_choices,max_choices) VALUES
('ความหวาน',0,1),('น้ำแข็ง',0,1),('เลือกนม',0,1),('ช็อตกาแฟ',0,1),('ท็อปปิง',0,1)
ON CONFLICT(name) DO NOTHING;
INSERT INTO option_values(group_id,name,extra_price)
SELECT g.id,o.name,o.extra FROM (VALUES
 ('ความหวาน','0%',0),('ความหวาน','25%',0),('ความหวาน','50%',0),('ความหวาน','75%',0),('ความหวาน','100%',0),
 ('น้ำแข็ง','น้ำแข็งปกติ',0),('น้ำแข็ง','น้ำแข็งน้อย',0),('เลือกนม','นมสด',0),('เลือกนม','เปลี่ยนเป็นนมโอ๊ต',15),
 ('ช็อตกาแฟ','เพิ่มเอสเปรสโซ 1 ช็อต',20),('ท็อปปิง','เพิ่มไข่มุก',10)
) o(group_name,name,extra) JOIN option_groups g ON g.name=o.group_name
ON CONFLICT(group_id,name) DO NOTHING;
INSERT INTO product_option_groups(product_id,group_id)
SELECT p.id,g.id FROM products p CROSS JOIN option_groups g
WHERE p.sku IN ('CF001','CF002','CF003','TE001','TE002','TE003','TE004','OT002') AND (
g.name IN ('ความหวาน','น้ำแข็ง') OR (g.name='เลือกนม' AND p.sku IN ('CF001','CF003','TE001','OT002'))
OR (g.name='ช็อตกาแฟ' AND p.sku IN ('CF001','CF002','CF003')) OR (g.name='ท็อปปิง' AND p.sku IN ('TE001','TE003','OT002')))
ON CONFLICT DO NOTHING;
