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
