-- BrewSpace standalone schema for an empty PostgreSQL 16 database.
-- For Spring Boot with Flyway, use the original migrations instead.
\set ON_ERROR_STOP on
BEGIN;

-- V1__catalog.sql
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

-- V2__store.sql
CREATE DOMAIN thb AS numeric(12,2) CHECK (VALUE >= 0 AND VALUE <> 'NaN'::numeric);
CREATE DOMAIN quantity AS numeric(16,4) CHECK (VALUE >= 0 AND VALUE <> 'NaN'::numeric);

CREATE TABLE users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    email text NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND email <> ''),
    password_hash text NOT NULL CHECK (password_hash <> ''),
    display_name text NOT NULL,
    active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE roles (
    code text PRIMARY KEY
);
INSERT INTO roles VALUES ('CUSTOMER'), ('BARISTA'), ('ADMIN'), ('OWNER');
CREATE TABLE user_roles (
    user_id uuid REFERENCES users ON DELETE CASCADE,
    role_code text REFERENCES roles,
    PRIMARY KEY (user_id, role_code)
);
CREATE TABLE refresh_tokens (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
    token_hash text NOT NULL UNIQUE CHECK (token_hash <> ''),
    issued_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL CHECK (expires_at > issued_at),
    revoked_at timestamptz,
    replaced_by uuid REFERENCES refresh_tokens
);
CREATE INDEX refresh_user_idx ON refresh_tokens(user_id, expires_at);

CREATE TABLE categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE CHECK (btrim(name) <> '')
);
ALTER TABLE products ADD COLUMN category_id uuid REFERENCES categories,
    ADD COLUMN image_url text;
CREATE INDEX category_products_idx ON products(category_id, id);
CREATE TABLE product_variants (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL REFERENCES products,
    name text NOT NULL CHECK (btrim(name) <> ''),
    price thb NOT NULL,
    available boolean NOT NULL DEFAULT true,
    UNIQUE(product_id, name),
    UNIQUE(product_id, id)
);
INSERT INTO product_variants(product_id,name,price,available)
SELECT id,'ปกติ',price,available FROM products;

CREATE TABLE option_groups (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE,
    min_choices integer NOT NULL DEFAULT 0 CHECK (min_choices >= 0),
    max_choices integer NOT NULL DEFAULT 1 CHECK (max_choices >= greatest(1,min_choices))
);
CREATE TABLE option_values (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id uuid NOT NULL REFERENCES option_groups,
    name text NOT NULL,
    extra_price thb NOT NULL DEFAULT 0,
    UNIQUE(group_id,name),
    UNIQUE(group_id,id)
);
CREATE TABLE product_option_groups (
    product_id uuid REFERENCES products,
    group_id uuid REFERENCES option_groups,
    PRIMARY KEY(product_id,group_id)
);

CREATE TABLE carts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL UNIQUE REFERENCES users,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE cart_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    cart_id uuid NOT NULL REFERENCES carts ON DELETE CASCADE,
    product_id uuid NOT NULL,
    variant_id uuid NOT NULL,
    quantity integer NOT NULL CHECK (quantity > 0),
    FOREIGN KEY(product_id,variant_id) REFERENCES product_variants(product_id,id),
    UNIQUE(id,product_id)
);
CREATE INDEX cart_items_cart_idx ON cart_items(cart_id);
CREATE TABLE cart_item_options (
    cart_item_id uuid,
    product_id uuid NOT NULL,
    group_id uuid NOT NULL,
    option_id uuid,
    PRIMARY KEY(cart_item_id,option_id),
    FOREIGN KEY(cart_item_id,product_id) REFERENCES cart_items(id,product_id) ON DELETE CASCADE,
    FOREIGN KEY(product_id,group_id) REFERENCES product_option_groups,
    FOREIGN KEY(group_id,option_id) REFERENCES option_values(group_id,id)
);

CREATE TABLE orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number text NOT NULL UNIQUE,
    user_id uuid NOT NULL REFERENCES users,
    idempotency_key text NOT NULL CHECK (btrim(idempotency_key) <> ''),
    status text NOT NULL DEFAULT 'PENDING_PAYMENT' CHECK (status IN
        ('PENDING_PAYMENT','CONFIRMED','PREPARING','READY_FOR_PICKUP','COMPLETED','CANCELLED')),
    subtotal thb NOT NULL,
    discount thb NOT NULL DEFAULT 0,
    total thb NOT NULL CHECK (total = subtotal - discount),
    note text,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL CHECK (expires_at > created_at),
    completed_at timestamptz,
    CHECK ((status = 'COMPLETED') = (completed_at IS NOT NULL)),
    UNIQUE(user_id,idempotency_key),
    UNIQUE(user_id,id)
);
CREATE INDEX orders_customer_idx ON orders(user_id,created_at DESC,id);
CREATE INDEX orders_queue_idx ON orders(status,created_at,id);
CREATE INDEX orders_expiry_idx ON orders(expires_at) WHERE status='PENDING_PAYMENT';
CREATE INDEX orders_report_idx ON orders(completed_at) WHERE status='COMPLETED';

CREATE TABLE order_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES orders,
    variant_id uuid NOT NULL REFERENCES product_variants,
    product_name text NOT NULL,
    variant_name text NOT NULL,
    quantity integer NOT NULL CHECK (quantity > 0),
    unit_price thb NOT NULL,
    unit_cost numeric(16,4) NOT NULL CHECK (unit_cost >= 0 AND unit_cost <> 'NaN'::numeric),
    recipe_snapshot jsonb NOT NULL CHECK (jsonb_typeof(recipe_snapshot)='array')
);
CREATE INDEX order_items_order_idx ON order_items(order_id);
CREATE TABLE order_item_options (
    order_item_id uuid REFERENCES order_items,
    option_id uuid REFERENCES option_values,
    group_name text NOT NULL,
    option_name text NOT NULL,
    extra_price thb NOT NULL,
    PRIMARY KEY(order_item_id,option_id)
);
CREATE TABLE order_status_history (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id uuid NOT NULL REFERENCES orders,
    status text NOT NULL CHECK (status IN
        ('PENDING_PAYMENT','CONFIRMED','PREPARING','READY_FOR_PICKUP','COMPLETED','CANCELLED')),
    actor_id uuid REFERENCES users,
    reason text,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_history_idx ON order_status_history(order_id,id);

CREATE TABLE payments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES orders,
    idempotency_key text NOT NULL UNIQUE CHECK (btrim(idempotency_key) <> ''),
    provider_reference text UNIQUE,
    amount thb NOT NULL,
    status text NOT NULL CHECK (status IN ('PENDING','PAID','FAILED','RECONCILIATION')),
    created_at timestamptz NOT NULL DEFAULT now(),
    paid_at timestamptz,
    CHECK (status <> 'PAID' OR paid_at IS NOT NULL)
);
CREATE INDEX payments_order_idx ON payments(order_id);
CREATE UNIQUE INDEX payments_one_paid_idx ON payments(order_id) WHERE status='PAID';
CREATE TABLE refunds (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    payment_id uuid NOT NULL REFERENCES payments,
    idempotency_key text NOT NULL UNIQUE CHECK (btrim(idempotency_key) <> ''),
    amount thb NOT NULL CHECK (amount > 0),
    status text NOT NULL CHECK (status IN ('PENDING','REFUNDED','FAILED')),
    created_at timestamptz NOT NULL DEFAULT now(),
    refunded_at timestamptz,
    CHECK ((status='REFUNDED') = (refunded_at IS NOT NULL))
);
CREATE INDEX refunds_payment_idx ON refunds(payment_id);

-- V3__inventory.sql
CREATE TABLE ingredients (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE,
    unit text NOT NULL CHECK (btrim(unit) <> ''),
    on_hand quantity NOT NULL DEFAULT 0,
    reserved quantity NOT NULL DEFAULT 0 CHECK (reserved <= on_hand),
    available numeric(16,4) GENERATED ALWAYS AS (on_hand - reserved) STORED,
    unit_cost numeric(16,6) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0 AND unit_cost <> 'NaN'::numeric),
    low_stock_threshold quantity NOT NULL DEFAULT 0
);
CREATE TABLE recipes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    variant_id uuid UNIQUE REFERENCES product_variants,
    option_id uuid UNIQUE REFERENCES option_values,
    CHECK (num_nonnulls(variant_id,option_id) = 1)
);
CREATE TABLE recipe_items (
    recipe_id uuid REFERENCES recipes ON DELETE CASCADE,
    ingredient_id uuid REFERENCES ingredients,
    amount quantity NOT NULL CHECK (amount > 0),
    PRIMARY KEY(recipe_id,ingredient_id)
);
CREATE TABLE inventory_reservations (
    order_id uuid REFERENCES orders,
    ingredient_id uuid REFERENCES ingredients,
    amount quantity NOT NULL CHECK (amount > 0),
    status text NOT NULL DEFAULT 'RESERVED' CHECK (status IN ('RESERVED','RELEASED','CONSUMED')),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY(order_id,ingredient_id)
);
CREATE INDEX reservations_active_idx ON inventory_reservations(ingredient_id)
    WHERE status='RESERVED';

CREATE TABLE inventory_transactions (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ingredient_id uuid NOT NULL REFERENCES ingredients,
    order_id uuid,
    kind text NOT NULL,
    amount numeric(16,4) NOT NULL CHECK (amount <> 0 AND amount <> 'NaN'::numeric),
    actor_id uuid REFERENCES users,
    reason text,
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY(order_id,ingredient_id) REFERENCES inventory_reservations,
    CHECK ((order_id IS NULL AND ((kind='RECEIVE' AND amount > 0)
        OR (kind='ADJUST' AND nullif(btrim(reason),'') IS NOT NULL)))
        OR (order_id IS NOT NULL AND kind IN ('RESERVE','RELEASE','CONSUME') AND amount > 0)),
    UNIQUE(order_id,ingredient_id,kind)
);
CREATE INDEX inventory_ledger_idx ON inventory_transactions(ingredient_id,id DESC);

-- Apply deltas only for rows actually inserted, including ON CONFLICT DO NOTHING.
CREATE FUNCTION apply_inventory_event() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.order_id IS NOT NULL AND NOT EXISTS (
        SELECT FROM inventory_reservations
        WHERE order_id=NEW.order_id AND ingredient_id=NEW.ingredient_id
          AND amount=NEW.amount AND status=CASE NEW.kind
              WHEN 'RESERVE' THEN 'RESERVED' WHEN 'RELEASE' THEN 'RELEASED'
              WHEN 'CONSUME' THEN 'CONSUMED' END
    ) THEN
        RAISE EXCEPTION 'Inventory event does not match reservation';
    END IF;
    UPDATE ingredients SET
        on_hand = on_hand + CASE NEW.kind
            WHEN 'CONSUME' THEN -NEW.amount
            WHEN 'RECEIVE' THEN NEW.amount WHEN 'ADJUST' THEN NEW.amount ELSE 0 END,
        reserved = reserved + CASE NEW.kind
            WHEN 'RESERVE' THEN NEW.amount
            WHEN 'RELEASE' THEN -NEW.amount WHEN 'CONSUME' THEN -NEW.amount ELSE 0 END
    WHERE id=NEW.ingredient_id;
    RETURN NEW;
END $$;
CREATE TRIGGER apply_event AFTER INSERT ON inventory_transactions
    FOR EACH ROW EXECUTE FUNCTION apply_inventory_event();

CREATE FUNCTION guard_inventory_balance() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP='INSERT' THEN
        IF NEW.on_hand=0 AND NEW.reserved=0 THEN RETURN NEW; END IF;
    ELSIF pg_trigger_depth()>1 OR (NEW.on_hand,NEW.reserved)=(OLD.on_hand,OLD.reserved) THEN
        RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Change inventory through inventory_transactions';
END $$;
CREATE TRIGGER inventory_balance_guard BEFORE INSERT OR UPDATE OF on_hand,reserved ON ingredients
    FOR EACH ROW EXECUTE FUNCTION guard_inventory_balance();

CREATE FUNCTION record_reservation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP='INSERT' THEN
        IF NEW.status <> 'RESERVED' THEN
            RAISE EXCEPTION 'Reservation must start as RESERVED';
        END IF;
    ELSE
        IF NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF;
        IF OLD.status <> 'RESERVED' OR NEW.status='RESERVED'
            OR (NEW.order_id,NEW.ingredient_id,NEW.amount,NEW.created_at)
            IS DISTINCT FROM (OLD.order_id,OLD.ingredient_id,OLD.amount,OLD.created_at) THEN
            RAISE EXCEPTION 'Invalid reservation change';
        END IF;
    END IF;
    INSERT INTO inventory_transactions(ingredient_id,order_id,kind,amount)
    VALUES (NEW.ingredient_id,NEW.order_id,
        CASE NEW.status WHEN 'RESERVED' THEN 'RESERVE'
            WHEN 'RELEASED' THEN 'RELEASE' ELSE 'CONSUME' END,NEW.amount);
    RETURN NEW;
END $$;
CREATE TRIGGER reservation_event AFTER INSERT OR UPDATE ON inventory_reservations
    FOR EACH ROW EXECUTE FUNCTION record_reservation();

CREATE FUNCTION reject_history_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'History is append-only';
END $$;
CREATE TRIGGER inventory_immutable BEFORE UPDATE OR DELETE ON inventory_transactions
    FOR EACH ROW EXECUTE FUNCTION reject_history_change();
CREATE TRIGGER history_immutable BEFORE UPDATE OR DELETE ON order_status_history
    FOR EACH ROW EXECUTE FUNCTION reject_history_change();

-- V4__membership_and_audit.sql
CREATE TABLE loyalty_accounts (
    user_id uuid PRIMARY KEY REFERENCES users,
    balance bigint NOT NULL DEFAULT 0 CHECK (balance >= 0)
);
CREATE TABLE point_transactions (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES loyalty_accounts,
    order_id uuid,
    event_key text NOT NULL UNIQUE CHECK (btrim(event_key) <> ''),
    kind text NOT NULL CHECK (kind IN ('EARN','REDEEM','ADJUST')),
    points integer NOT NULL CHECK (points <> 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY(user_id,order_id) REFERENCES orders(user_id,id),
    CHECK ((kind='EARN' AND order_id IS NOT NULL AND points > 0)
        OR (kind='REDEEM' AND points < 0) OR kind='ADJUST')
);
CREATE UNIQUE INDEX points_once_idx ON point_transactions(order_id) WHERE kind='EARN';
CREATE INDEX points_user_idx ON point_transactions(user_id,id DESC);
CREATE FUNCTION apply_points() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.kind='EARN' THEN
        PERFORM FROM orders WHERE id=NEW.order_id AND status='COMPLETED' FOR UPDATE;
        IF NOT FOUND THEN RAISE EXCEPTION 'Order is not completed'; END IF;
    END IF;
    UPDATE loyalty_accounts SET balance=balance+NEW.points WHERE user_id=NEW.user_id;
    RETURN NEW;
END $$;
CREATE TRIGGER points_event AFTER INSERT ON point_transactions
    FOR EACH ROW EXECUTE FUNCTION apply_points();
CREATE TRIGGER points_immutable BEFORE UPDATE OR DELETE ON point_transactions
    FOR EACH ROW EXECUTE FUNCTION reject_history_change();

CREATE TABLE coupons (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code text NOT NULL UNIQUE CHECK (code=upper(btrim(code)) AND code <> ''),
    discount_amount thb NOT NULL CHECK (discount_amount > 0),
    starts_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL CHECK (expires_at > starts_at),
    usage_limit integer NOT NULL CHECK (usage_limit > 0),
    used_count integer NOT NULL DEFAULT 0 CHECK (used_count BETWEEN 0 AND usage_limit)
);
CREATE TABLE coupon_usages (
    order_id uuid PRIMARY KEY REFERENCES orders,
    coupon_id uuid NOT NULL REFERENCES coupons,
    used_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX coupon_usage_idx ON coupon_usages(coupon_id);
CREATE FUNCTION apply_coupon() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    UPDATE coupons SET used_count=used_count+1 WHERE id=NEW.coupon_id
        AND starts_at <= statement_timestamp() AND expires_at > statement_timestamp()
        AND used_count < usage_limit;
    IF NOT FOUND THEN RAISE EXCEPTION 'Coupon expired, inactive or exhausted'; END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER coupon_event AFTER INSERT ON coupon_usages
    FOR EACH ROW EXECUTE FUNCTION apply_coupon();
CREATE TRIGGER coupon_immutable BEFORE UPDATE OR DELETE ON coupon_usages
    FOR EACH ROW EXECUTE FUNCTION reject_history_change();

CREATE TABLE notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users,
    order_id uuid,
    message text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    read_at timestamptz,
    FOREIGN KEY(user_id,order_id) REFERENCES orders(user_id,id)
);
CREATE INDEX inbox_idx ON notifications(user_id,created_at DESC,id);
CREATE TABLE audit_logs (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    actor_id uuid REFERENCES users,
    action text NOT NULL CHECK (btrim(action) <> ''),
    entity_type text NOT NULL,
    entity_id uuid,
    details jsonb NOT NULL DEFAULT '{}',
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_entity_idx ON audit_logs(entity_type,entity_id,id DESC);
CREATE INDEX audit_time_idx ON audit_logs(created_at DESC,id);
CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION reject_history_change();

-- V5__mvp_catalog_and_history.sql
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

-- V6__paid_total.sql
-- Only settled payments must match the order. Preserve discrepancies for reconciliation.
ALTER TABLE orders ADD CONSTRAINT orders_id_total_unique UNIQUE (id,total);
ALTER TABLE payments
    ADD COLUMN paid_amount numeric(12,2) GENERATED ALWAYS AS
        (CASE WHEN status='PAID' THEN amount END) STORED,
    ADD CONSTRAINT payments_paid_total_fk FOREIGN KEY (order_id,paid_amount)
        REFERENCES orders(id,total);

COMMIT;
