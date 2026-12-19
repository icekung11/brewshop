import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'vite';

const WRITE_MODE = process.env.BREWSHOP_TEST_WRITES === '1';

async function apiFetch(baseUrl, path, { method = 'GET', body, token, idempotencyKey } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(5000),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, json, text };
}

async function main() {
  const server = await createServer({
    configFile: './vite.config.ts',
    server: { port: 0, strictPort: false },
    logLevel: 'silent',
  });

  await server.listen();
  const address = server.httpServer?.address();
  const port = typeof address === 'object' && address ? address.port : 5173;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  try {
    // 1. Probe Spring Boot via Vite proxy (/api -> http://localhost:8080)
    const probe = await apiFetch(baseUrl, '/products?page=0&size=20');
    if (probe.status >= 502 || probe.status === 500 && !probe.json) {
      console.error(
        `BLOCKED: Vite proxy cannot reach Spring Boot at http://localhost:8080 (HTTP ${probe.status})`
      );
      process.exitCode = 1;
      return;
    }

    assert.equal(probe.status, 200, `GET /products expected 200, got ${probe.status}`);
    assert.ok(Array.isArray(probe.json?.content), 'products.content must be array');
    console.log(`PASS: GET /api/v1/products via proxy (items=${probe.json.content.length})`);

    // 2. Product detail + 404 envelope
    const missing = await apiFetch(baseUrl, `/products/${randomUUID()}`);
    assert.equal(missing.status, 404);
    assert.ok(missing.json?.code && missing.json?.message && missing.json?.traceId);
    console.log('PASS: GET /api/v1/products/{missing} -> 404 envelope via proxy');

    const categories = await apiFetch(baseUrl, '/categories');
    assert.equal(categories.status, 200, `GET /categories expected 200, got ${categories.status}`);
    console.log('PASS: GET /api/v1/categories via proxy');

    // 3. Unauthenticated RBAC check
    const unauthCart = await apiFetch(baseUrl, '/cart');
    assert.equal(unauthCart.status, 401, `GET /cart expected 401, got ${unauthCart.status}`);
    console.log('PASS: GET /api/v1/cart without token -> 401');

    if (!WRITE_MODE) {
      console.log('INFO: Set BREWSHOP_TEST_WRITES=1 to run live auth/cart/checkout/tracking write tests');
      return;
    }

    // 4. Auth register -> refresh -> logout -> login
    const creds = {
      email: `fe-live-${randomUUID()}@example.test`,
      password: `Pass-${randomUUID()}`,
      displayName: 'Frontend Proxy Live Test',
    };
    const reg = await apiFetch(baseUrl, '/auth/register', { method: 'POST', body: creds });
    assert.equal(reg.status, 201);
    assert.ok(reg.json?.accessToken && reg.json?.refreshToken);

    const refreshed = await apiFetch(baseUrl, '/auth/refresh', {
      method: 'POST',
      body: { refreshToken: reg.json.refreshToken },
    });
    assert.equal(refreshed.status, 200);
    assert.ok(refreshed.json?.accessToken && refreshed.json?.refreshToken);

    const loggedOut = await apiFetch(baseUrl, '/auth/logout', {
      method: 'POST',
      body: { refreshToken: refreshed.json.refreshToken },
    });
    assert.equal(loggedOut.status, 204);

    const login = await apiFetch(baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: creds.email, password: creds.password },
    });
    assert.equal(login.status, 200);
    const token = login.json.accessToken;
    console.log('PASS: auth register/refresh/logout/login via proxy');

    // 5. Customer RBAC enforcement on staff/admin/owner
    const custStaff = await apiFetch(baseUrl, '/staff/orders', { token });
    assert.equal(custStaff.status, 403);
    const custAdmin = await apiFetch(baseUrl, '/admin/ingredients', { token });
    assert.equal(custAdmin.status, 403);
    const custOwner = await apiFetch(baseUrl, '/owner/audit-logs?page=0&size=5', { token });
    assert.equal(custOwner.status, 403);
    console.log('PASS: customer denied staff/admin/owner (403) via proxy');

    // 6. Cart + Checkout + Mock Payment + Order Tracking
    const availableProduct = probe.json.content.find((p) => p.available);
    assert.ok(availableProduct, 'Need at least one available product for cart/checkout');

    const added = await apiFetch(baseUrl, '/cart/items', {
      method: 'POST',
      token,
      body: { productId: availableProduct.id, quantity: 1 },
    });
    assert.equal(added.status, 201);
    const cartId = added.json.id;
    assert.ok(cartId, 'cart.id required');

    const order = await apiFetch(baseUrl, '/orders', {
      method: 'POST',
      token,
      idempotencyKey: randomUUID(),
      body: { cartId, pickupType: 'ASAP', note: 'Live proxy test' },
    });
    assert.equal(order.status, 201);
    const orderId = order.json.id;

    const paid = await apiFetch(baseUrl, `/orders/${orderId}/payments/mock`, {
      method: 'POST',
      token,
      idempotencyKey: randomUUID(),
      body: {},
    });
    assert.equal(paid.status, 200);

    const tracked = await apiFetch(baseUrl, `/orders/${orderId}`, { token });
    assert.equal(tracked.status, 200);
    assert.equal(tracked.json.status, 'CONFIRMED');
    console.log('PASS: cart -> checkout -> mock payment -> tracking via proxy');

    // 7. Optional Staff / Admin / Owner role checks if env credentials provided
    if (process.env.BREWSHOP_STAFF_EMAIL && process.env.BREWSHOP_STAFF_PASSWORD) {
      const staffLogin = await apiFetch(baseUrl, '/auth/login', {
        method: 'POST',
        body: {
          email: process.env.BREWSHOP_STAFF_EMAIL,
          password: process.env.BREWSHOP_STAFF_PASSWORD,
        },
      });
      assert.equal(staffLogin.status, 200);
      const q = await apiFetch(baseUrl, '/staff/orders?page=0&size=20', {
        token: staffLogin.json.accessToken,
      });
      assert.equal(q.status, 200);
      console.log('PASS: staff queue via proxy');
    }

    if (process.env.BREWSHOP_ADMIN_EMAIL && process.env.BREWSHOP_ADMIN_PASSWORD) {
      const adminLogin = await apiFetch(baseUrl, '/auth/login', {
        method: 'POST',
        body: {
          email: process.env.BREWSHOP_ADMIN_EMAIL,
          password: process.env.BREWSHOP_ADMIN_PASSWORD,
        },
      });
      assert.equal(adminLogin.status, 200);
      const ing = await apiFetch(baseUrl, '/admin/ingredients', {
        token: adminLogin.json.accessToken,
      });
      assert.equal(ing.status, 200);
      console.log('PASS: admin ingredients via proxy');
    }

    if (process.env.BREWSHOP_OWNER_EMAIL && process.env.BREWSHOP_OWNER_PASSWORD) {
      const ownerLogin = await apiFetch(baseUrl, '/auth/login', {
        method: 'POST',
        body: {
          email: process.env.BREWSHOP_OWNER_EMAIL,
          password: process.env.BREWSHOP_OWNER_PASSWORD,
        },
      });
      assert.equal(ownerLogin.status, 200);
      const today = new Date().toISOString().slice(0, 10);
      const sales = await apiFetch(
        baseUrl,
        `/owner/reports/sales?from=${today}&to=${today}`,
        { token: ownerLogin.json.accessToken }
      );
      assert.equal(sales.status, 200);
      const audit = await apiFetch(baseUrl, '/owner/audit-logs?page=0&size=10', {
        token: ownerLogin.json.accessToken,
      });
      assert.equal(audit.status, 200);
      console.log('PASS: owner sales & audit-logs via proxy');
    }
  } finally {
    await server.close();
  }
}

main().catch((err) => {
  console.error('LIVE_VERIFY_FAILED:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
