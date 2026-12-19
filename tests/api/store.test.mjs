import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';

const port = Number(process.env.BREW_PORT ?? 8080);
const base = 'http://127.0.0.1:' + port + '/api/v1';
const fixture = process.env.BREW_PORT && process.env.BREW_FIXTURE;

async function request(path, expected, { method = 'GET', body, token, key } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  if (key) headers['Idempotency-Key'] = key;
  const response = await fetch(base + path, {
    method, headers, body: JSON.stringify(body), redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
  assert.equal(response.status, expected, method + ' ' + path);
  if (expected === 204) return;
  assert.match(response.headers.get('content-type') ?? '', /json/i);
  const data = await response.json();
  if (expected >= 400) {
    for (const field of ['code', 'message', 'traceId']) {
      assert.equal(typeof data[field], 'string', field);
      assert.ok(data[field].trim(), field);
    }
    assert.ok(Object.hasOwn(data, 'fieldErrors'));
  }
  return data;
}

const post = (path, expected, body, token, key) =>
  request(path, expected, { method: 'POST', body, token, key });

function credentials() {
  return {
    email: 'brew-test-' + randomUUID() + '@example.test',
    password: 'Local-Automation-' + randomUUID(),
    displayName: 'Local API test',
  };
}

function tokens(value) {
  for (const field of ['accessToken', 'refreshToken']) {
    assert.ok(typeof value[field] === 'string' && value[field].length > 0, field);
  }
  return value;
}

function camelCase(value) {
  if (value === null || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    assert.ok(!key.includes('_'), 'Unexpected snake_case field: ' + key);
    camelCase(child);
  }
}

test('STORE-01 protected profile and cart require authentication (401)', async () => {
  const probes = await Promise.allSettled(['/cart', '/users/me'].map(path => request(path, 401)));
  assert.deepEqual(probes.flatMap(result => result.status === 'rejected' ? [result.reason.message] : []), []);
});

test('STORE-02 invalid catalog pagination (400)', async () => {
  await request('/products?page=-1&size=20', 400);
});

test('STORE-03 store routes available', async () => {
  await request('/categories', 200);
});

test('Local checkout workflow', {
  skip: process.env.BREWSHOP_TEST_WRITES !== '1' && 'Requires a disposable local database',
}, async t => {
  await request('/categories', 200);
  let owner;
  let cart;
  let order;
  const account = credentials();
  await t.test('STORE-04 auth register, duplicate 409, login, refresh and logout', async () => {
    await post('/auth/register', 400, { ...account, password: 'short' });
    tokens(await post('/auth/register', 201, account));
    await post('/auth/login', 401, { ...account, password: randomUUID() });
    await post('/auth/register', 409, account);
    const session = tokens(await post('/auth/login', 200, account));
    const refreshed = tokens(await post('/auth/refresh', 200, { refreshToken: session.refreshToken }));
    assert.ok(refreshed.refreshToken !== session.refreshToken, 'refresh token rotates');
    await post('/auth/logout', 204, { refreshToken: refreshed.refreshToken });
    await post('/auth/refresh', 401, { refreshToken: refreshed.refreshToken });
    const login = tokens(await post('/auth/login', 200, account));
    const profile = await request('/users/me', 200, { token: login.accessToken });
    assert.deepEqual(profile, { id: login.user.id, email: account.email,
      displayName: account.displayName, roles: ['CUSTOMER'] });
    await request('/users/me', 400, {
      method: 'PATCH', token: login.accessToken, body: { displayName: ' ' },
    });
    const updated = await request('/users/me', 200, {
      method: 'PATCH', token: login.accessToken, body: { displayName: 'Updated API test' },
    });
    assert.deepEqual(updated, { ...profile, displayName: 'Updated API test' });
    assert.deepEqual(await request('/users/me', 200, { token: login.accessToken }), updated);
    owner = login.accessToken;
  });
  await t.test('STORE-05 customer denied staff route (403)', { skip: !owner }, async () => {
    await request('/staff/orders', 403, { token: owner });
  });
  await t.test('STORE-06 cart validation, add and update', { skip: !owner }, async () => {
    const initial = await request('/cart', 200, { token: owner });
    assert.deepEqual(initial.items, []);
    assert.ok(initial.cartId);
    assert.equal(initial.currency, 'THB');
    await post('/orders', 409, { cartId: initial.cartId, pickupType: 'ASAP' }, owner, randomUUID());
    const menu = await request('/products?page=0&size=20', 200);
    const item = menu.content.find(product => product.available);
    assert.ok(item, 'Need an available seeded product on the first page');
    await post('/cart/items', 400, { productId: item.id, quantity: 0 }, owner);
    const added = await post('/cart/items', 201, { productId: item.id, quantity: 1 }, owner);
    assert.equal(added.items.length, 1);
    camelCase(added);
    assert.equal(added.cartId, initial.cartId);
    assert.equal(added.items[0].productId, item.id);
    const updated = await request('/cart/items/' + added.items[0].id, 200, {
      method: 'PATCH', token: owner, body: { quantity: 2 },
    });
    assert.equal(updated.items[0].quantity, 2);
    camelCase(updated);
    assert.equal(Math.round(updated.total * 100), Math.round(updated.items[0].unitPrice * 200));
    assert.equal(updated.items[0].lineTotal, updated.total);
    assert.deepEqual((await request('/cart', 200, { token: owner })).items, updated.items);
    cart = updated;
  });
  await t.test('STORE-07 checkout replay, detail and total', { skip: !cart }, async () => {
    const key = randomUUID();
    const input = { cartId: cart.cartId, pickupType: 'ASAP', note: 'Local API test' };
    const created = await post('/orders', 201, input, owner, key);
    camelCase(created);
    assert.ok(created.orderId && created.orderNumber);
    assert.equal(created.status, 'PENDING_PAYMENT');
    assert.equal(created.total, cart.total);
    assert.equal((await post('/orders', 201, input, owner, key)).orderId, created.orderId);
    assert.equal((await request('/orders/' + created.orderId, 200, { token: owner })).orderId, created.orderId);
    const first = await request('/orders?page=0&size=1', 200, { token: owner });
    camelCase(first);
    assert.equal(first.page, 0);
    assert.equal(first.size, 1);
    assert.equal(first.totalElements, 1);
    assert.deepEqual(first.content.map(row => row.orderId), [created.orderId]);
    assert.deepEqual(await request('/orders?page=1&size=1', 200, { token: owner }),
      { content: [], page: 1, size: 1, totalElements: 1 });
    assert.deepEqual((await request('/cart', 200, { token: owner })).items, []);
    order = created;
  });
  await t.test('STORE-08 other customer cannot read or pay for the order (404)', { skip: !order }, async () => {
    const other = tokens(await post('/auth/register', 201, credentials())).accessToken;
    const path = '/orders/' + order.orderId;
    await request(path, 404, { token: other });
    await post(path + '/payments/mock', 404, undefined, other, randomUUID());
    assert.equal((await request(path, 200, { token: owner })).status, 'PENDING_PAYMENT');
  });
  await t.test('STORE-09 mock payment replay, confirmation and conflict', { skip: !order }, async () => {
    const path = '/orders/' + order.orderId;
    const paymentPath = path + '/payments/mock';
    const key = randomUUID();
    const payment = await post(paymentPath, 200, undefined, owner, key);
    camelCase(payment);
    assert.ok(payment.paymentId && payment.paidAt);
    assert.equal(payment.orderId, order.orderId);
    assert.equal(payment.amount, order.total);
    assert.deepEqual(await post(paymentPath, 200, undefined, owner, key), payment);
    await post(paymentPath, 409, undefined, owner, randomUUID());
    assert.equal((await request(path, 200, { token: owner })).status, 'CONFIRMED');
  });
  if (!fixture || !owner) return t.test('Isolated role and stock checks', {skip:true}, () => {});
  const users = { CUSTOMER: owner };
  const routes = [
    ['/cart', ['CUSTOMER']],
    ['/staff/orders', ['BARISTA','ADMIN']],
    ['/admin/ingredients', ['ADMIN']],
    ['/owner/reports/sales', ['OWNER']],
    ['/owner/audit-logs', ['OWNER']],
  ];
  for (const role of ['CUSTOMER','BARISTA','ADMIN','OWNER']) {
    await t.test('Access rules for ' + role, async () => {
      if (role !== 'CUSTOMER') {
        const login = await post('/auth/login', 200, {
          email: role.toLowerCase() + '@example.test', password: fixture,
        });
        users[role] = login.accessToken;
      }
      const token = users[role];
      assert.deepEqual((await request('/users/me', 200, {token})).roles, [role]);
      for (const [path, allowed] of routes) {
        await request(path, allowed.includes(role) ? 200 : 403, {token});
      }
    });
  }
  async function stock(onHand, reserved) {
    const list = await request('/admin/ingredients', 200, {token:users.ADMIN});
    const row = list.find(i => i.name === 'fixture');
    assert.deepEqual([row.onHand,row.reserved,row.available], [onHand,reserved,onHand-reserved]);
  }
  await t.test('STORE-10 payment replay keeps one reservation and preparation consumes once',
    {skip: !order}, async () => {
      const path = '/orders/' + order.orderId;
      const advance = (token,status,expected) => request('/staff' + path + '/status', expected,
        {method:'PATCH', token, body:{status}});
      const verify = async status => assert.equal((await request(path,200,{token:owner})).status,status);
      await stock(10,4);
      for (const token of [owner,users.OWNER]) await advance(token,'PREPARING',403);
      await advance(users.BARISTA,'COMPLETED',409);
      await verify('CONFIRMED');
      await stock(10,4);
      for (const [token,status] of [[users.BARISTA,'PREPARING'],[users.ADMIN,'READY_FOR_PICKUP'],
        [users.BARISTA,'COMPLETED']]) {
        await advance(token,status,200);
        await verify(status);
        await stock(6,0);
      }
      await advance(users.ADMIN,'PREPARING',409);
      await verify('COMPLETED');
      await stock(6,0);
    });
  await t.test('STORE-11 insufficient stock rolls back and cancellation releases once',
    {skip: !cart}, async () => {
      const added = await post('/cart/items',201,{productId:cart.items[0].productId,quantity:4},owner);
      const body = {cartId:added.cartId,pickupType:'ASAP'};
      await post('/orders',409,body,owner,randomUUID());
      await stock(6,0);
      assert.equal((await request('/orders',200,{token:owner})).totalElements,1);
      assert.deepEqual((await request('/cart',200,{token:owner})).items,added.items);
      await request('/cart/items/' + added.items[0].id,200,{method:'PATCH',token:owner,body:{quantity:3}});
      const pending = await post('/orders',201,body,owner,randomUUID());
      await stock(6,6);
      const path = '/orders/' + pending.orderId;
      for (let i=0;i<2;i++) {
        await post(path + '/cancel',200,undefined,owner);
        assert.equal((await request(path,200,{token:owner})).status,'CANCELLED');
        await stock(6,0);
      }
    });
});
