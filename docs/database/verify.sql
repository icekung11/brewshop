\set ON_ERROR_STOP on
BEGIN;
SET LOCAL search_path = public;
DO $$
DECLARE
    customer uuid;
    first_order uuid;
    second_order uuid;
    bean uuid;
    coupon uuid;
    log_id bigint;
    history_table text;
BEGIN
    IF to_regclass('public.flyway_schema_history') IS NOT NULL THEN
        IF (SELECT count(DISTINCT version) FROM flyway_schema_history
            WHERE success AND version IN ('1','2','3','4','5','6')) <> 6 THEN
            RAISE EXCEPTION 'Expected Flyway V1-V6';
        END IF;
    END IF;
    IF (SELECT count(*) FROM products) <> 6
        OR (SELECT count(*) FROM product_variants) <> 6
        OR (SELECT count(DISTINCT category_id) FROM products) <> 3
        OR EXISTS (SELECT FROM products WHERE category_id IS NULL) THEN
        RAISE EXCEPTION 'Expected fresh catalog';
    END IF;
    BEGIN
        INSERT INTO product_variants(product_id,name,price)
            SELECT product_id,name,price FROM product_variants LIMIT 1;
        RAISE EXCEPTION 'Duplicate variant accepted';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    FOREACH history_table IN ARRAY ARRAY['inventory_transactions','order_status_history',
        'point_transactions','coupon_usages','audit_logs'] LOOP
        BEGIN
            EXECUTE format('TRUNCATE TABLE %I', history_table);
            RAISE EXCEPTION 'TRUNCATE allowed on %', history_table;
        EXCEPTION WHEN raise_exception THEN
            IF SQLERRM <> 'History is append-only' THEN RAISE; END IF;
        END;
    END LOOP;
    INSERT INTO users(email,password_hash,display_name)
        VALUES (gen_random_uuid() || '@example.invalid','disabled','test') RETURNING id INTO customer;
    INSERT INTO orders(user_id,order_number,idempotency_key,subtotal,total,expires_at)
        VALUES (customer,gen_random_uuid()::text,'a',85,85,now()+interval '10 minutes') RETURNING id INTO first_order;
    INSERT INTO orders(user_id,order_number,idempotency_key,subtotal,total,expires_at)
        VALUES (customer,gen_random_uuid()::text,'b',85,85,now()+interval '10 minutes') RETURNING id INTO second_order;
    INSERT INTO ingredients(name,unit) VALUES (gen_random_uuid()::text,'g') RETURNING id INTO bean;
    INSERT INTO inventory_transactions(ingredient_id,kind,amount) VALUES (bean,'RECEIVE',18);
    BEGIN
        INSERT INTO inventory_transactions(ingredient_id,kind,amount,reason)
            VALUES (bean,'ADJUST',-19,'test negative stock');
        RAISE EXCEPTION 'Negative stock accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    INSERT INTO inventory_reservations(order_id,ingredient_id,amount) VALUES(first_order,bean,18);
    BEGIN
        INSERT INTO orders(user_id,order_number,idempotency_key,subtotal,total,expires_at)
            VALUES (customer,gen_random_uuid()::text,'a',85,85,now()+interval '10 minutes');
        RAISE EXCEPTION 'Duplicate checkout accepted';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO inventory_reservations(order_id,ingredient_id,amount) VALUES(first_order,bean,18);
        RAISE EXCEPTION 'Duplicate reservation accepted';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO inventory_transactions(ingredient_id,kind,amount,reason)
            VALUES (bean,'ADJUST',-1,'below reserved');
        RAISE EXCEPTION 'Stock below reserved accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    INSERT INTO payments(order_id,idempotency_key,amount,status)
        VALUES(first_order,'attempt',84,'RECONCILIATION');
    BEGIN
        UPDATE payments SET status='PAID',paid_at=now() WHERE order_id=first_order;
        RAISE EXCEPTION 'Wrong paid amount accepted';
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO payments(order_id,idempotency_key,amount,status)
            VALUES(second_order,'attempt',85,'PENDING');
        RAISE EXCEPTION 'Duplicate payment key accepted';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO inventory_reservations(order_id,ingredient_id,amount) VALUES(second_order,bean,18);
        RAISE EXCEPTION 'Oversold';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    UPDATE inventory_reservations SET status='RELEASED' WHERE order_id=first_order;
    UPDATE inventory_reservations SET status='RELEASED' WHERE order_id=first_order;
    INSERT INTO inventory_reservations(order_id,ingredient_id,amount) VALUES(second_order,bean,18);
    UPDATE inventory_reservations SET status='CONSUMED' WHERE order_id=second_order;
    IF NOT EXISTS (SELECT FROM ingredients WHERE id=bean AND on_hand=0 AND reserved=0 AND available=0)
        OR (SELECT count(*) FROM inventory_transactions WHERE ingredient_id=bean) <> 5 THEN
        RAISE EXCEPTION 'Ledger mismatch';
    END IF;
    INSERT INTO payments(order_id,idempotency_key,amount,status,paid_at)
        VALUES (second_order,gen_random_uuid()::text,85,'PAID',now());
    BEGIN
        INSERT INTO payments(order_id,idempotency_key,amount,status,paid_at)
            VALUES (second_order,gen_random_uuid()::text,85,'PAID',now());
        RAISE EXCEPTION 'Duplicate payment';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    UPDATE orders SET status='COMPLETED',completed_at=now() WHERE id=second_order;
    INSERT INTO loyalty_accounts(user_id) VALUES (customer);
    INSERT INTO point_transactions(user_id,order_id,event_key,kind,points)
        VALUES(customer,second_order,gen_random_uuid()::text,'EARN',5);
    BEGIN
        INSERT INTO point_transactions(user_id,order_id,event_key,kind,points)
            VALUES(customer,second_order,gen_random_uuid()::text,'EARN',5);
        RAISE EXCEPTION 'Duplicate points';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    IF (SELECT balance FROM loyalty_accounts WHERE user_id=customer) <> 5 THEN
        RAISE EXCEPTION 'Wrong balance';
    END IF;
    INSERT INTO coupons(code,discount_amount,starts_at,expires_at,usage_limit)
        VALUES (upper(gen_random_uuid()::text),5,now()-interval '1 hour',now()+interval '1 hour',1)
        RETURNING id INTO coupon;
    INSERT INTO coupon_usages(order_id,coupon_id) VALUES(first_order,coupon);
    BEGIN
        INSERT INTO coupon_usages(order_id,coupon_id) VALUES(second_order,coupon);
        RAISE EXCEPTION 'Limit bypassed';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'Coupon expired, inactive or exhausted' THEN RAISE; END IF;
    END;
    INSERT INTO audit_logs(action,entity_type) VALUES ('TEST','orders') RETURNING id INTO log_id;
    BEGIN
        DELETE FROM audit_logs WHERE id=log_id;
        RAISE EXCEPTION 'Audit deletion allowed';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'History is append-only' THEN RAISE; END IF;
    END;
END $$;
SELECT count(*) AS business_tables FROM pg_tables
WHERE schemaname='public' AND tablename <> 'flyway_schema_history';
ROLLBACK;
