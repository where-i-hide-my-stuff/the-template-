// Needs a migrated test database in DATABASE_URL
const { test, before, after } = require('node:test');
const assert = require('node:assert');

if (!process.env.TEST_DATABASE_URL) throw new Error('Set TEST_DATABASE_URL');
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.JWT_SECRET = 'test-only-secret-0123456789abcdefghij';
let app, url;
const email = `t${Date.now()}@example.com`;
const password = 'password123';

before(async () => {
  app = await require('../dist/app').createApp();
  await app.listen(0, '127.0.0.1');
  url = (await app.getUrl()) + '/api/';
});
after(() => app.close());

const call = (path, { body, cookie, headers, method } = {}) =>
  fetch(url + path, {
    method: method ?? (body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }), ...headers },
    body: body && JSON.stringify(body),
  });

test('bad input and foreign origins are refused', async () => {
  assert.equal((await call('auth/register', { body: { email: 'x', password: '1' } })).status, 400);
  assert.equal((await call('auth/register', { body: { email, password, role: 'ADMIN' } })).status, 400);
  const res = await call('auth/register', { body: { email, password }, headers: { Origin: 'https://evil.example' } });
  assert.equal(res.status, 403);
});

test('register, login, roles, logout', async () => {
  assert.equal((await call('auth/me')).status, 401);
  assert.equal((await call('auth/register', { body: { email, password } })).status, 201);
  const login = await call('auth/login', { body: { email, password } });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('auth/me', { cookie })).status, 200);
  assert.equal((await call('auth/users', { cookie })).status, 403);

  // Items: a customer can read but not create
  const item = { name: 'Coffee', priceCents: 250 };
  assert.equal((await call('items', { cookie })).status, 200);
  assert.equal((await call('items', { cookie, body: item })).status, 403);

  // Roles are read from the database, so promoting applies at once
  await app.get(require('../dist/database/prisma.service').PrismaService).user.update({ where: { email }, data: { role: 'ADMIN' } });
  const made = await (await call('items', { cookie, body: item })).json();
  assert.equal((await call('items', { cookie, body: { ...item, name: '   ' } })).status, 400);
  const edit = { ...item, priceCents: 300, version: made.version };
  const path = `items/${made.id}`;
  const saved = await call(path, { cookie, body: edit, method: 'PATCH' });
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).version, made.version + 1);
  assert.equal((await (await call(path, { cookie })).json()).priceCents, 300);
  await call('items', { cookie, body: item });
  const first = await (await call('items?limit=1', { cookie })).json();
  assert.equal(first.items.length, 1);
  assert.equal(first.hasMore, true);
  assert.equal((await call(path, { cookie, body: edit, method: 'PATCH' })).status, 409);
  assert.equal((await call(path, { cookie, method: 'DELETE' })).status, 200);
  assert.equal((await call(path, { cookie })).status, 404);
  assert.equal((await call('items/99999999999', { cookie, method: 'DELETE' })).status, 400);
  assert.equal((await call('auth/logout', { cookie, body: {} })).status, 200);
  assert.equal((await call('auth/me', { cookie })).status, 401);
});

test('health and security headers', async () => {
  const res = await call('health');
  assert.equal(res.status, 200);
  assert.ok(res.headers.get('strict-transport-security'));
  assert.equal(res.headers.get('x-powered-by'), null);
});
