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
