import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

function query(sql) {
  const port = Number(process.env.BREW_TEST_DB_PORT);
  assert.ok(Number.isInteger(port) && port > 0 && port <= 65535);
  const result = execFileSync('C:/Program Files/PostgreSQL/16/bin/psql.exe', [
    '-X', '-w', '-h', '127.0.0.1', '-p', String(port), '-U', 'postgres',
    '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-c', sql,
  ], { encoding: 'utf8', env: { ...process.env, PGCLIENTENCODING: 'UTF8' } });
  return JSON.parse(result.trim());
}

export function checkTeaCart() {
  const cart = query(`select row_to_json(x) from (
    select p.sku, v.price as base, c.quantity, coalesce(sum(o.extra_price),0) as extras,
      array_agg(o.name) as choices
    from cart_items c join product_variants v on v.id=c.variant_id
    join products p on p.id=v.product_id join carts a on a.id=c.cart_id
    join users u on u.id=a.user_id left join cart_item_options co on co.cart_item_id=c.id
    left join option_values o on o.id=co.option_id where u.email='fixture@example.test'
    group by c.id,p.sku,v.price,c.quantity
  ) x`);
  assert.equal(cart.sku, 'TE003');
  assert.equal(cart.base, 80);
  assert.equal(cart.quantity, 2);
  assert.ok(cart.choices.some(choice => choice.includes('25%')));
  return (cart.base + cart.extras) * cart.quantity;
}

export function checkPaidOrder(path, expected) {
  const id = path.split('/').pop();
  assert.match(id, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i);
  const order = query(`select row_to_json(x) from (
    select o.status,o.total,p.amount as paid,i.quantity,i.unit_price,i.variant_name,
      array(select option_name from order_item_options where order_item_id=i.id) as choices
    from orders o join order_items i on i.order_id=o.id join payments p on p.order_id=o.id
    where o.id='${id}' and p.status='PAID'
  ) x`);
  assert.equal(order.status, 'COMPLETED');
  assert.ok(order.choices.some(choice => choice.includes('25%')));
  assert.equal(order.quantity, 2);
  assert.equal(order.unit_price * order.quantity, expected);
  assert.equal(order.total, expected);
  assert.equal(order.paid, expected);
  console.log('PASS PostgreSQL receipt', JSON.stringify(order));
}
