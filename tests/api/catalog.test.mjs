import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const base = 'http://127.0.0.1:' + (process.env.BREW_PORT || '8080') + '/api/v1/products';
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;

async function get(path, status = 200) {
  const url = base + path;
  const response = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  }).catch(error => {
    throw new Error('GET ' + url + ' failed: ' + (error.cause?.code ?? error.message), { cause: error });
  });
  assert.equal(response.status, status, url);
  assert.match(response.headers.get('content-type') ?? '', /^application\/(?:[\w.-]+\+)?json(?:;|$)/i);
  return response.json();
}

function nonempty(value, field) {
  assert.equal(typeof value, 'string', field);
  assert.ok(value.trim(), field);
}

function product({ id, name, description, price, available }) {
  assert.match(id, uuid);
  nonempty(name, 'name');
  assert.equal(typeof description, 'string');
  assert.ok(Number.isFinite(price) && price >= 0, 'nonnegative price in baht');
  assert.equal(typeof available, 'boolean');
  return { id, name, description, price, available };
}

async function page(index, size) {
  const data = await get('?page=' + index + '&size=' + size);
  assert.equal(data.page, index);
  assert.equal(data.size, size);
  assert.ok(Number.isSafeInteger(data.totalElements) && data.totalElements >= 0);
  assert.ok(Array.isArray(data.content));
  const remaining = Math.max(0, data.totalElements - index * size);
  assert.equal(data.content.length, Math.min(size, remaining));
  const items = data.content.map(product);
  assert.equal(new Set(items.map(item => item.id)).size, items.length, 'unique IDs');
  return { items, total: data.totalElements };
}

test('CAT-01 public menu, first page', async () => {
  await page(0, 20);
});

test('CAT-02 public detail matches menu including price and availability', async () => {
  const { items } = await page(0, 20);
  assert.ok(items.length, 'Missing fixture: seed at least one visible product');
  for (const item of items) {
    assert.deepEqual(product(await get('/' + item.id)), item);
  }
});

test('CAT-03 missing UUID returns structured 404', async t => {
  const id = randomUUID();
  t.diagnostic('GET ' + base + '/' + id);
  const error = await get('/' + id, 404);
  for (const field of ['code', 'message', 'traceId']) nonempty(error[field], field);
  assert.ok(Object.hasOwn(error, 'fieldErrors'), 'fieldErrors');
});

test('CAT-04 minimum positive page size', async () => {
  await page(0, 1);
});

test('CAT-06 V1 peach tea preserves fractional baht', async () => {
  const id = 'b0ea0000-0000-4000-8000-000000000005';
  const tea = product(await get('/' + id));
  assert.equal(tea.id, id);
  assert.equal(tea.name, 'ชาพีช');
  assert.equal(tea.price, 72.5);
  assert.equal(tea.available, true);
});

test('CAT-05 empty page beyond last retains pagination totals', async () => {
  const { total } = await page(0, 20);
  const result = await page(Math.ceil(total / 20), 20);
  assert.equal(result.total, total);
  assert.deepEqual(result.items, []);
});
