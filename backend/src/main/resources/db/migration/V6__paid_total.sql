-- Only settled payments must match the order. Preserve discrepancies for reconciliation.
ALTER TABLE orders ADD CONSTRAINT orders_id_total_unique UNIQUE (id,total);
ALTER TABLE payments
    ADD COLUMN paid_amount numeric(12,2) GENERATED ALWAYS AS
        (CASE WHEN status='PAID' THEN amount END) STORED,
    ADD CONSTRAINT payments_paid_total_fk FOREIGN KEY (order_id,paid_amount)
        REFERENCES orders(id,total);
