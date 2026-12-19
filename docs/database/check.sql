\set ON_ERROR_STOP on
BEGIN;
CREATE TEMP TABLE session_marker (id integer);
SET LOCAL search_path = pg_temp;
\ir ../../backend/src/main/resources/db/migration/V1__catalog.sql

DO $$
BEGIN
    IF (SELECT count(*) FROM products) <> 6
       OR (SELECT count(*) FROM products WHERE NOT available) <> 1
       OR NOT EXISTS (SELECT FROM products WHERE id = 'b0ea0000-0000-4000-8000-000000000005'
                      AND name = 'ชาพีช' AND price = 72.50 AND available)
       OR EXISTS (SELECT FROM products WHERE id = '00000000-0000-0000-0000-000000000000')
       OR (SELECT available FROM products ORDER BY id LIMIT 1 OFFSET 5) IS DISTINCT FROM false
    THEN RAISE EXCEPTION 'Unexpected catalog data';
    END IF;
    BEGIN
        UPDATE products SET price = -0.01;
        RAISE EXCEPTION 'Negative price accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        INSERT INTO products SELECT * FROM products LIMIT 1;
        RAISE EXCEPTION 'Duplicate UUID accepted';
    EXCEPTION WHEN unique_violation THEN NULL;
    END;
    BEGIN
        UPDATE products SET name = '   ';
        RAISE EXCEPTION 'Blank name accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        UPDATE products SET available = NULL;
        RAISE EXCEPTION 'Null availability accepted';
    EXCEPTION WHEN not_null_violation THEN NULL;
    END;
END $$;

ANALYZE products;
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM products ORDER BY id LIMIT 2 OFFSET 2;
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM products WHERE id = 'b0ea0000-0000-4000-8000-000000000005';
ROLLBACK;
