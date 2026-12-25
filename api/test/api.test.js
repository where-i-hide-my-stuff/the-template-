// Needs a migrated test database in DATABASE_URL
const { test, before, after } = require('node:test');
const assert = require('node:assert');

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

const call = (path, { body, cookie, headers } = {}) =>
  fetch(url + path, {
    method: body ? 'POST' : 'GET',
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
  assert.equal((await call('auth/logout', { cookie, body: {} })).status, 200);
  assert.equal((await call('auth/me', { cookie })).status, 401);
});

test('health and security headers', async () => {
  const res = await call('health');
  assert.equal(res.status, 200);
  assert.ok(res.headers.get('strict-transport-security'));
  assert.equal(res.headers.get('x-powered-by'), null);
});
