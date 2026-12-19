INSERT INTO categories(id, name) VALUES
    ('b0ea0000-0000-4000-8000-000000000101', 'กาแฟ'),
    ('b0ea0000-0000-4000-8000-000000000102', 'ชา'),
    ('b0ea0000-0000-4000-8000-000000000103', 'เบเกอรี')
ON CONFLICT (name) DO NOTHING;

UPDATE products AS p SET category_id = c.id
FROM (VALUES
    ('b0ea0000-0000-4000-8000-000000000001'::uuid, 'กาแฟ'),
    ('b0ea0000-0000-4000-8000-000000000002', 'กาแฟ'),
    ('b0ea0000-0000-4000-8000-000000000003', 'ชา'),
    ('b0ea0000-0000-4000-8000-000000000004', 'กาแฟ'),
    ('b0ea0000-0000-4000-8000-000000000005', 'ชา'),
    ('b0ea0000-0000-4000-8000-000000000006', 'เบเกอรี')
) AS seed(product_id, category_name)
JOIN categories AS c ON c.name = seed.category_name
WHERE p.id = seed.product_id AND p.category_id IS NULL;

CREATE TRIGGER inventory_no_truncate BEFORE TRUNCATE ON inventory_transactions
    FOR EACH STATEMENT EXECUTE FUNCTION reject_history_change();
CREATE TRIGGER order_history_no_truncate BEFORE TRUNCATE ON order_status_history
    FOR EACH STATEMENT EXECUTE FUNCTION reject_history_change();
CREATE TRIGGER points_no_truncate BEFORE TRUNCATE ON point_transactions
    FOR EACH STATEMENT EXECUTE FUNCTION reject_history_change();
CREATE TRIGGER coupons_no_truncate BEFORE TRUNCATE ON coupon_usages
    FOR EACH STATEMENT EXECUTE FUNCTION reject_history_change();
CREATE TRIGGER audit_no_truncate BEFORE TRUNCATE ON audit_logs
    FOR EACH STATEMENT EXECUTE FUNCTION reject_history_change();
