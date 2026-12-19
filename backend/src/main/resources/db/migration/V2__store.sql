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
