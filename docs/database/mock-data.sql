\set ON_ERROR_STOP on
BEGIN;

INSERT INTO products(id,name,description,price,available)
VALUES ('d0000000-0000-4000-8000-000000000001','Demo Latte','Mock catalog item',85,true);
INSERT INTO product_variants(id,product_id,name,price)
VALUES ('d0000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000001','Regular',85);
INSERT INTO ingredients(id,name,unit)
VALUES ('d0000000-0000-4000-8000-000000000003','Demo coffee beans','g');
INSERT INTO inventory_transactions(ingredient_id,kind,amount)
VALUES ('d0000000-0000-4000-8000-000000000003','RECEIVE',100);
INSERT INTO recipes(id,variant_id)
VALUES ('d0000000-0000-4000-8000-000000000004','d0000000-0000-4000-8000-000000000002');
INSERT INTO recipe_items(recipe_id,ingredient_id,amount)
VALUES ('d0000000-0000-4000-8000-000000000004','d0000000-0000-4000-8000-000000000003',18);
INSERT INTO users(id,email,password_hash,display_name,active)
VALUES ('d0000000-0000-4000-8000-000000000005','brew-demo@example.invalid','disabled','Demo Customer',false);
INSERT INTO orders(id,user_id,order_number,idempotency_key,status,subtotal,total,expires_at)
VALUES
('d0000000-0000-4000-8000-000000000006','d0000000-0000-4000-8000-000000000005','DEMO-001','demo-checkout-1','PENDING_PAYMENT',85,85,now()+interval '10 minutes'),
('d0000000-0000-4000-8000-000000000007','d0000000-0000-4000-8000-000000000005','DEMO-002','demo-checkout-2','CONFIRMED',85,85,now()+interval '10 minutes');
INSERT INTO order_items(order_id,variant_id,product_name,variant_name,quantity,unit_price,unit_cost,recipe_snapshot)
SELECT id,'d0000000-0000-4000-8000-000000000002','Demo Latte','Regular',1,85,0,
       '[{"ingredientId":"d0000000-0000-4000-8000-000000000003","amount":18}]'
FROM orders WHERE order_number IN ('DEMO-001','DEMO-002');
INSERT INTO inventory_reservations(order_id,ingredient_id,amount)
SELECT id,'d0000000-0000-4000-8000-000000000003',18
FROM orders WHERE order_number IN ('DEMO-001','DEMO-002');
INSERT INTO payments(order_id,idempotency_key,provider_reference,amount,status,paid_at)
VALUES ('d0000000-0000-4000-8000-000000000007','demo-payment-2','DEMO-PAY-002',85,'PAID',now());
COMMIT;

SELECT order_number, orders.status AS order_status, payments.status AS payment_status
FROM orders LEFT JOIN payments ON payments.order_id=orders.id
WHERE order_number IN ('DEMO-001','DEMO-002') ORDER BY order_number;
SELECT on_hand,reserved,available FROM ingredients
WHERE id='d0000000-0000-4000-8000-000000000003';