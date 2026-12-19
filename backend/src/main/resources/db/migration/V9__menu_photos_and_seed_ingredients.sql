-- Assign studio specialty-cafe photos matching the Figma Brewshop visual direction
-- to the 6 catalog items that previously had NULL image_url, preserving the 3
-- existing Wikimedia Commons photographs on TE001, TE003, and TE004.
UPDATE products p
SET image_url = s.photo
FROM (VALUES
  ('CF001', '/images/iced-latte.jpg'),
  ('CF002', '/images/iced-americano.jpg'),
  ('CF003', '/images/iced-mocha.jpg'),
  ('TE002', '/images/peach-tea.jpg'),
  ('OT001', '/images/butter-croissant.jpg'),
  ('OT002', '/images/iced-cocoa.jpg')
) AS s(sku, photo)
WHERE p.sku = s.sku AND p.image_url IS NULL;

-- Seed default cafe ingredients so Admin inventory & Owner low-stock reports
-- have realistic starting materials out of the box.
WITH inserted AS (
  INSERT INTO ingredients(name, unit, unit_cost, low_stock_threshold)
  VALUES
    ('เมล็ดกาแฟเอสเปรสโซคั่วกลาง-เข้ม', 'g', 0.85, 500),
    ('นมสดพาสเจอร์ไรส์', 'ml', 0.06, 2000),
    ('นมโอ๊ตบาริสต้า', 'ml', 0.12, 1000),
    ('ใบชาไทยคัดพิเศษ', 'g', 0.45, 300),
    ('ผงมัทฉะแท้', 'g', 3.20, 200),
    ('ผงโกโก้เข้มข้น', 'g', 0.65, 300)
  ON CONFLICT (name) DO NOTHING
  RETURNING id, name
)
INSERT INTO inventory_transactions(ingredient_id, kind, amount, reason)
SELECT
  i.id,
  'RECEIVE',
  CASE i.name
    WHEN 'นมสดพาสเจอร์ไรส์' THEN 6000
    WHEN 'นมโอ๊ตบาริสต้า' THEN 900
    WHEN 'เมล็ดกาแฟเอสเปรสโซคั่วกลาง-เข้ม' THEN 2500
    WHEN 'ใบชาไทยคัดพิเศษ' THEN 1200
    WHEN 'ผงมัทฉะแท้' THEN 600
    ELSE 1000
  END,
  'สต็อกตั้งต้นของร้าน'
FROM inserted i;
