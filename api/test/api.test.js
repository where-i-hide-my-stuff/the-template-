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
  assert.equal((await call('users', { cookie })).status, 403);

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

const db = () => app.get(require('../dist/database/prisma.service').PrismaService);
const login = (who, pass) => call('auth/login', { body: { email: who, password: pass } });
const cookieOf = (res) => res.headers.get('set-cookie').split(';')[0];

// Creates a user directly, so tests stay under the register rate limit
async function makeUser(name, role) {
  const who = `${name}-${Date.now()}@example.com`;
  const { hash } = require('bcryptjs');
  const user = await db().user.create({ data: { email: who, password: await hash(password, 4), role } });
  const token = await app.get(require('@nestjs/jwt').JwtService).signAsync({ sub: user.id, v: 0 });
  return { id: user.id, email: who, cookie: `token=${token}` };
}

test('password change signs out other sessions', async () => {
  const me = await makeUser('pw', 'CUSTOMER');
  const change = (currentPassword, newPassword) =>
    call('auth/password', { cookie: me.cookie, body: { currentPassword, newPassword } });
  assert.equal((await change('wrong-password', 'new-password-1')).status, 400);
  assert.equal((await change(password, 'short')).status, 400);
  const done = await change(password, 'new-password-1');
  assert.equal(done.status, 200);
  assert.equal((await call('auth/me', { cookie: me.cookie })).status, 401);
  assert.equal((await call('auth/me', { cookie: cookieOf(done) })).status, 200);
  assert.equal((await login(me.email, password)).status, 401);
  assert.equal((await login(me.email, 'new-password-1')).status, 200);
});

test('admin manages roles and disables users', async () => {
  const admin = await makeUser('boss', 'ADMIN');
  const staff = await makeUser('staff', 'STAFF');
  const patch = (id, body, cookie = admin.cookie) => call(`users/${id}`, { method: 'PATCH', body, cookie });

  assert.equal((await call('users', { cookie: staff.cookie })).status, 403);
  assert.equal((await patch(staff.id, { role: 'ADMIN' }, staff.cookie)).status, 403);
  const list = await (await call('users?limit=1', { cookie: admin.cookie })).json();
  assert.equal(list.items.length, 1);
  assert.equal(list.hasMore, true);
  assert.equal(list.items[0].password, undefined);

  assert.equal((await patch(admin.id, { role: 'CUSTOMER' })).status, 400);
  assert.equal((await patch(staff.id, { role: 'OWNER' })).status, 400);
  assert.equal((await patch(staff.id, { role: null })).status, 400);
  assert.equal((await patch(2147483647, { disabled: true })).status, 404);

  assert.equal((await patch(staff.id, { role: 'CUSTOMER' })).status, 200);
  assert.equal((await patch(staff.id, { disabled: true })).status, 200);
  assert.equal((await call('auth/me', { cookie: staff.cookie })).status, 401);
  assert.equal((await login(staff.email, password)).status, 401);
  assert.equal((await patch(staff.id, { disabled: false })).status, 200);
  // Sessions from before the account was disabled stay dead
  assert.equal((await call('auth/me', { cookie: staff.cookie })).status, 401);
});

test('every error has the same shape', async () => {
  const bad = await (await call('auth/register', { body: { email: 'x', password: '1' } })).json();
  assert.equal(bad.statusCode, 400);
  assert.equal(bad.code, 'BAD_REQUEST');
  assert.equal(typeof bad.message, 'string');
  assert.ok(bad.errors.length > 0);
  const missing = await (await call('nope')).json();
  assert.equal(missing.code, 'NOT_FOUND');
  const broken = await fetch(url + 'auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
  assert.equal(broken.status, 400);
  assert.equal((await broken.json()).code, 'BAD_REQUEST');
});

test('health and security headers', async () => {
  const res = await call('health');
  assert.equal(res.status, 200);
  assert.ok(res.headers.get('strict-transport-security'));
  assert.equal(res.headers.get('x-powered-by'), null);
});
