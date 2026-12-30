// Accounts, security, contact messages: the parts every project has
const { test } = require('node:test');
const assert = require('node:assert');
const {
  address,
  call,
  cookieOf,
  db,
  email,
  linkToken,
  login,
  mails,
  makeUser,
  password,
  service,
} = require('./helpers');

test('bad input and foreign origins are refused', async () => {
  assert.equal((await call('auth/register', { body: { email: 'x', password: '1' } })).status, 400);
  assert.equal((await call('auth/register', { body: { email, password, role: 'ADMIN' } })).status, 400);
  const res = await call('auth/register', { body: { email, password }, headers: { Origin: 'https://evil.example' } });
  assert.equal(res.status, 403);
});

test('register, login, roles, logout', async () => {
  assert.equal((await call('auth/me')).status, 401);
  const made = await call('auth/register', { body: { email, password } });
  assert.deepEqual([made.status, await made.json()], [201, { ok: true, confirmEmail: true }]);
  // Not usable until the email is confirmed
  assert.equal((await call('auth/login', { body: { email, password } })).status, 403);
  const token = linkToken(email);
  assert.equal((await call('auth/verify', { body: { token, password: 'someone-else' } })).status, 400);
  assert.equal((await call('auth/verify', { body: { token, password } })).status, 200);
  assert.equal((await call('auth/verify', { body: { token, password } })).status, 400);
  const login = await call('auth/login', { body: { email, password } });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('auth/me', { cookie })).status, 200);
  assert.equal((await call('users', { cookie })).status, 403);

  // Roles are read from the database, so promoting applies at once
  await db().user.update({ where: { email }, data: { role: 'ADMIN' } });
  assert.equal((await call('users', { cookie })).status, 200);
  assert.equal((await call('auth/logout', { cookie, body: {} })).status, 200);
  assert.equal((await call('auth/me', { cookie })).status, 401);
});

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
  const broken = await fetch(address() + 'auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  });
  assert.equal(broken.status, 400);
  assert.equal((await broken.json()).code, 'BAD_REQUEST');
});

test('registering a taken email looks the same as a new one', async () => {
  const me = await makeUser('taken', 'CUSTOMER');
  const again = await call('auth/register', { body: { email: me.email, password: 'another-password' } });
  assert.equal(again.status, 201);
  assert.deepEqual(await again.json(), { ok: true, confirmEmail: true });
  assert.equal(mails.findLast((mail) => mail.to === me.email).subject, 'You already have an account');
  assert.equal((await login(me.email, password)).status, 200);
});

// "Forgot password" answers before its email is prepared, so wait for it
async function mailTo(to, subject) {
  for (let i = 0; i < 200; i++) {
    if (mails.some((mail) => mail.to === to && mail.subject === subject)) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error(`No "${subject}" email`);
}

test('password reset works once and signs out everywhere', async () => {
  const me = await makeUser('reset', 'CUSTOMER');
  const before = mails.length;
  assert.equal((await call('auth/forgot', { body: { email: 'nobody@example.com' } })).status, 200);
  assert.equal(mails.length, before);
  assert.equal((await call('auth/forgot', { body: { email: me.email } })).status, 200);
  await mailTo(me.email, 'Reset your password');
  const body = { token: linkToken(me.email), newPassword: 'fresh-password-1' };
  assert.equal((await call('auth/reset', { body })).status, 200);
  assert.equal((await call('auth/reset', { body })).status, 400);
  assert.equal((await call('auth/me', { cookie: me.cookie })).status, 401);
  assert.equal((await login(me.email, password)).status, 401);
  assert.equal((await login(me.email, 'fresh-password-1')).status, 200);
});

test('expired links are refused', async () => {
  const me = await makeUser('late', 'CUSTOMER');
  await call('auth/forgot', { body: { email: me.email } });
  await mailTo(me.email, 'Reset your password');
  await db().authToken.updateMany({ where: { userId: me.id }, data: { expiresAt: new Date(0) } });
  const body = { token: linkToken(me.email), newPassword: 'fresh-password-1' };
  assert.equal((await call('auth/reset', { body })).status, 400);
});

test('a backup code works once, and two used at the same moment both stay used', async () => {
  const me = await makeUser('codes', 'CUSTOMER');
  const sha = (value) => require('node:crypto').createHash('sha256').update(value).digest('hex');
  const account = service(require('../dist/auth/account.service').AccountService);
  await db().user.update({ where: { id: me.id }, data: { backupCodes: [sha('aaaaaaaaaa'), sha('bbbbbbbbbb')] } });
  const user = { id: me.id, totpSecret: null };
  const used = await Promise.all(['aaaaaaaaaa', 'bbbbbbbbbb', 'aaaaaaaaaa'].map((c) => account.useCode(user, c)));
  assert.equal(used.filter(Boolean).length, 2);
  assert.deepEqual((await db().user.findUnique({ where: { id: me.id } })).backupCodes, []);
});

test('changing email needs the password and the link sent to the new address', async () => {
  const me = await makeUser('move', 'CUSTOMER');
  const newEmail = `moved-${Date.now()}@example.com`;
  const ask = (password_, to = newEmail) =>
    call('auth/email', { cookie: me.cookie, body: { password: password_, newEmail: to } });
  assert.equal((await ask('wrong-password')).status, 400);
  assert.equal((await ask(password, 'x@deleted.invalid')).status, 400);
  assert.equal((await ask(password)).status, 200);
  assert.equal(mails.findLast((mail) => mail.to === me.email).subject, 'Your email is being changed');
  const token = linkToken(newEmail);
  const confirm = (pass) => call('auth/email/confirm', { body: { token, password: pass } });
  assert.equal((await confirm('wrong-password')).status, 400);
  assert.equal((await confirm(password)).status, 200);
  assert.equal((await confirm(password)).status, 400);
  assert.equal((await call('auth/me', { cookie: me.cookie })).status, 401);
  assert.equal((await login(me.email, password)).status, 401);
  const signedIn = await login(newEmail, password);
  assert.equal(signedIn.status, 200);
  const data = await (await call('auth/export', { cookie: cookieOf(signedIn) })).json();
  assert.ok(data.activity.some((entry) => entry.action === 'email.changed'));
  assert.ok(data.activity.some((entry) => entry.action === 'login'));
});

test('a deleted account cannot be enabled again', async () => {
  const admin = await makeUser('keeper', 'ADMIN');
  const gone = await makeUser('gone', 'CUSTOMER');
  assert.equal((await call('auth/delete', { cookie: gone.cookie, body: { password } })).status, 200);
  const res = await call(`users/${gone.id}`, { method: 'PATCH', cookie: admin.cookie, body: { disabled: false } });
  assert.equal(res.status, 400);
});

test('cleanup removes expired links and old audit entries only', async () => {
  const me = await makeUser('tidy', 'CUSTOMER');
  const old = new Date(Date.now() - 400 * 86_400_000);
  await db().auditLog.create({ data: { action: 'old', actorId: me.id, targetId: me.id, createdAt: old } });
  await db().auditLog.create({ data: { action: 'new', actorId: me.id, targetId: me.id } });
  await db().authToken.create({
    data: { userId: me.id, type: 'RESET_PASSWORD', tokenHash: `x${me.id}`, expiresAt: old },
  });
  await service(require('../dist/common/cleanup.service').CleanupService).run();
  const left = await db().auditLog.findMany({ where: { actorId: me.id } });
  assert.deepEqual(
    left.map((entry) => entry.action),
    ['new'],
  );
  assert.equal(await db().authToken.count({ where: { userId: me.id } }), 0);
});

test('a failed email is saved, encrypted, and sent after a restart', async () => {
  const { MailService } = require('../dist/mail/mail.service');
  const to = `queue-${Date.now()}@example.com`;
  const sent = [];
  const before = new MailService(db());
  before.transport = { sendMail: () => Promise.reject(new Error('service down')) };
  await before.queue(to, 'Reset', 'secret-link');
  const saved = await db().email.findFirst({ where: { to } });
  assert.equal(saved.attempts, 1);
  assert.ok(!saved.text.includes('secret-link'));
  // A new service, as after a restart, finds it in the database
  await db().email.update({ where: { id: saved.id }, data: { nextTryAt: new Date(0) } });
  const after = new MailService(db());
  after.transport = { sendMail: async (mail) => sent.push(mail) };
  await Promise.all([after.processDue(), after.processDue()]);
  assert.deepEqual(
    sent.map((mail) => mail.text),
    ['secret-link'],
  );
  assert.equal(await db().email.count({ where: { to } }), 0);
});

test('every request has an id', async () => {
  const sent = await call('nope', { headers: { 'X-Request-Id': 'abc-123' } });
  assert.equal(sent.headers.get('x-request-id'), 'abc-123');
  assert.equal((await sent.json()).requestId, 'abc-123');
  const bad = await call('health', { headers: { 'X-Request-Id': 'not a valid id!' } });
  assert.notEqual(bad.headers.get('x-request-id'), 'not a valid id!');
});

test('slow database queries are stopped', async () => {
  await assert.rejects(db().$queryRaw`SELECT pg_sleep(5)::text`);
});

test('rate limits: login, and every other route', async () => {
  const from = (ip) => ({ 'X-Forwarded-For': ip });
  const statuses = [];
  for (let i = 0; i < 6; i++) {
    const body = { email: 'nobody@example.com', password };
    statuses.push((await call('auth/login', { body, headers: from('10.9.0.1') })).status);
  }
  assert.deepEqual(statuses, [401, 401, 401, 401, 401, 429]);
  let last;
  for (let i = 0; i < 101; i++) last = (await call('auth/me', { headers: from('10.9.0.2') })).status;
  assert.equal(last, 429);
  assert.equal((await call('health', { headers: from('10.9.0.2') })).status, 200);
});

test('the API documentation lists routes and input fields', async () => {
  const doc = await (await fetch(address().replace('/v1/', '/') + 'docs-json')).json();
  assert.ok(doc.paths['/api/v1/contact']);
  assert.ok(doc.components.schemas.Credentials.properties.email);
});

test('two-factor login, data export, account deletion and audit log', async () => {
  const { totp } = require('../dist/auth/totp');
  const address = `z${email}`;
  await call('auth/register', { body: { email: address, password } });
  await db().user.update({ where: { email: address }, data: { emailVerified: true } });
  const signIn = (code) => call('auth/login', { body: { email: address, password, code } });
  const cookie = (await signIn()).headers.get('set-cookie').split(';')[0];

  const { secret } = await (await call('auth/2fa/setup', { cookie, body: { password } })).json();
  const step = Math.floor(Date.now() / 30_000);
  const enabled = await call('auth/2fa/enable', { cookie, body: { code: totp(secret, step) } });
  assert.equal(enabled.status, 200);
  // Turning it on again must not hand out new backup codes without the password
  const { codes } = await enabled.json();
  const [first] = codes;
  assert.match(first, /^[a-f0-9]{20}$/);
  const again = await call('auth/2fa/enable', { cookie, body: { code: first } });
  assert.equal(again.status, 400);
  assert.equal((await signIn()).status, 401);
  assert.equal((await signIn(totp(secret, step))).status, 401); // a used code is refused
  assert.equal((await signIn(totp(secret, step + 1))).status, 200);
  assert.equal((await signIn(codes[1])).status, 200);
  assert.equal((await signIn(codes[1])).status, 401);
  // Shorter codes given out by earlier versions still work
  const user = await db().user.findUnique({ where: { email: address } });
  const backup = 'abcdef0123';
  const saved = require('node:crypto').createHash('sha256').update(backup).digest('hex');
  await db().user.update({ where: { id: user.id }, data: { backupCodes: [saved] } });
  assert.equal((await signIn(backup)).status, 200);
  assert.equal((await signIn(backup)).status, 401);

  const data = await (await call('auth/export', { cookie })).json();
  assert.equal(data.account.email, address);
  assert.equal(data.account.password, undefined);

  assert.equal((await call('users/audit', { cookie })).status, 403);
  assert.equal((await call('auth/delete', { cookie, body: { password: 'wrong-one' } })).status, 400);
  assert.equal((await call('auth/delete', { cookie, body: { password } })).status, 200);
  assert.equal((await call('auth/me', { cookie })).status, 401);
  assert.equal(await db().user.findUnique({ where: { email: address } }), null);
  assert.ok(await db().auditLog.findFirst({ where: { action: 'account.deleted' } }));
});

test('the audit log comes in pages, newest first, and says who did it', async () => {
  const admin = await makeUser('reader', 'ADMIN');
  for (const action of ['first', 'second'])
    await db().auditLog.create({ data: { action, actorId: admin.id, targetId: 5 } });
  // An entry can be about someone who is not in the database
  await db().auditLog.create({ data: { action: 'third', actorId: 2147483647, targetId: 5 } });
  const read = async (page) => (await call(`users/audit?limit=2&page=${page}`, { cookie: admin.cookie })).json();
  const one = await read(1);
  assert.deepEqual(
    one.items.map((entry) => [entry.action, entry.actorEmail]),
    [
      ['third', null],
      ['second', admin.email],
    ],
  );
  assert.equal(one.hasMore, true);
  assert.equal((await read(2)).items[0].action, 'first');
  // The next page after the last row, also when newer rows arrive
  assert.equal((await read(`1&after=${one.items[1].id}`)).items[0].action, 'first');
  assert.equal((await call('users/audit?after=x', { cookie: admin.cookie })).status, 400);
  assert.deepEqual(await read(100000), { items: [], hasMore: false });
});

test('secrets are encrypted, admins need 2FA, and wrong passwords pause the account', async () => {
  const address = `h${email}`;
  await call('auth/register', { body: { email: address, password } });
  await db().user.update({ where: { email: address }, data: { emailVerified: true, role: 'ADMIN' } });
  const signIn = (pass) => call('auth/login', { body: { email: address, password: pass } });
  const cookie = (await signIn(password)).headers.get('set-cookie').split(';')[0];

  process.env.REQUIRE_ADMIN_2FA = 'true';
  assert.equal((await call('users', { cookie })).status, 403);
  const { secret } = await (await call('auth/2fa/setup', { cookie, body: { password } })).json();
  delete process.env.REQUIRE_ADMIN_2FA;
  const saved = (await db().user.findUnique({ where: { email: address } })).totpSecret;
  assert.ok(saved.startsWith('v1.') && !saved.includes(secret));
  assert.equal(require('../dist/auth/secret-box').open(saved), secret);

  for (let i = 0; i < 5; i++) assert.equal((await signIn('wrong-password')).status, 401);
  assert.equal((await signIn(password)).status, 401); // paused
  await db().user.update({ where: { email: address }, data: { lockedUntil: new Date(0) } });
  assert.equal((await signIn(password)).status, 200);
});

test('health and security headers', async () => {
  const res = await call('health');
  assert.equal(res.status, 200);
  assert.ok(res.headers.get('strict-transport-security'));
  assert.equal(res.headers.get('x-powered-by'), null);
});

test('a paused account still lets its owner in from a known browser', async () => {
  const email = `owner-${Date.now()}@example.com`;
  const password = 'correct-horse-battery';
  const { hash } = require('bcryptjs');
  await db().user.create({ data: { email, password: await hash(password, 4), emailVerified: true } });
  const first = await call('auth/login', { body: { email, password } });
  const device = first.headers
    .getSetCookie()
    .find((c) => c.startsWith('device='))
    .split(';')[0];
  await db().user.update({ where: { email }, data: { lockedUntil: new Date(Date.now() + 60_000) } });
  assert.equal((await call('auth/login', { body: { email, password } })).status, 401);
  assert.equal((await call('auth/login', { body: { email, password }, cookie: 'device=wrong' })).status, 401);
  assert.equal((await call('auth/login', { body: { email, password }, cookie: device })).status, 200);
});

test('two admins demoting each other at once still leaves one', async () => {
  const { hash } = require('bcryptjs');
  const password = 'correct-horse-battery';
  await db().user.updateMany({ where: { role: 'ADMIN' }, data: { disabled: true } });
  const admins = [];
  for (const name of ['first', 'second']) {
    const email = `${name}-${Date.now()}@example.com`;
    const data = { email, password: await hash(password, 4), emailVerified: true, role: 'ADMIN' };
    const { id } = await db().user.create({ data });
    admins.push({ id, cookie: cookieOf(await call('auth/login', { body: { email, password } })) });
  }
  const [a, b] = admins;
  const demote = (from, to) =>
    call(`users/${to.id}`, { method: 'PATCH', cookie: from.cookie, body: { role: 'STAFF' } });
  await Promise.all([demote(a, b), demote(b, a)]);
  assert.equal(await db().user.count({ where: { role: 'ADMIN', disabled: false } }), 1);
});

test('a device cookie holding an object is ignored', async () => {
  const body = { email: 'nobody@example.com', password };
  for (const value of ['j:{"a":1}', 'j:{"length":1000}', 'j:[1,2]']) {
    const res = await call('auth/login', { body, cookie: `device=${encodeURIComponent(value)}` });
    assert.equal(res.status, 401);
  }
});

test('forgot password answers without waiting for the account lookup', async () => {
  const users = db().user;
  const original = users.findUnique;
  let release;
  users.findUnique = () => new Promise((resolve) => (release = () => resolve(null)));
  try {
    const answer = call('auth/forgot', { body: { email: 'nobody@example.com' } });
    const late = new Promise((resolve) => setTimeout(() => resolve({ status: 'waited' }), 1000));
    assert.equal((await Promise.race([answer, late])).status, 200);
  } finally {
    release?.();
    users.findUnique = original;
  }
});

test('the site can see the two-factor state, turn it off, and gets readable errors', async () => {
  const boss = await makeUser('twofactor', 'ADMIN');
  const me = async () => (await call('auth/me', { cookie: boss.cookie })).json();
  let state = await me();
  assert.deepEqual([state.twoFactor, state.needsTwoFactor], [false, false]);
  process.env.REQUIRE_ADMIN_2FA = 'true';
  state = await me();
  delete process.env.REQUIRE_ADMIN_2FA;
  assert.deepEqual([state.role, state.needsTwoFactor], ['ADMIN', true]);

  const { totp } = require('../dist/auth/totp');
  const { secret } = await (await call('auth/2fa/setup', { cookie: boss.cookie, body: { password } })).json();
  const code = totp(secret, Math.floor(Date.now() / 30_000));
  const { codes } = await (await call('auth/2fa/enable', { cookie: boss.cookie, body: { code } })).json();
  assert.equal((await me()).twoFactor, true);
  const off = await call('auth/2fa/disable', { cookie: boss.cookie, body: { password, code: codes[0] } });
  assert.equal(off.status, 200);
  assert.equal((await me()).twoFactor, false);

  const long = { currentPassword: password, newPassword: 'x'.repeat(80) };
  const refused = await call('auth/password', { cookie: boss.cookie, body: long });
  assert.deepEqual((await refused.json()).errors, ['The password is too long']);
});

test('contact messages: anyone sends, staff read, robots are ignored', async () => {
  const staff = await makeUser('desk', 'STAFF');
  const customer = await makeUser('visitor', 'CUSTOMER');
  const note = { name: ' Ben ', email: 'ben@example.com', message: 'Are you open on Sunday?' };
  process.env.CONTACT_EMAIL = 'desk@example.com';
  assert.equal((await call('contact', { body: note })).status, 200);
  assert.equal((await call('contact', { body: { ...note, message: 'BUY NOW', website: 'http://spam' } })).status, 200);
  delete process.env.CONTACT_EMAIL;
  assert.equal(mails.filter((mail) => mail.to === 'desk@example.com').length, 1);
  assert.equal((await call('contact', { body: { ...note, message: 'null \u0000 inside' } })).status, 400);
  assert.equal((await call('contact', { body: { ...note, email: 'nope' } })).status, 400);

  // Only picture uploads may be large
  assert.equal((await call('contact', { body: { name: 'x'.repeat(200_000) } })).status, 413);

  assert.equal((await call('contact')).status, 401);
  assert.equal((await call('contact', { cookie: customer.cookie })).status, 403);
  const { items } = await (await call('contact', { cookie: staff.cookie })).json();
  assert.deepEqual([items[0].name, items[0].message], ['Ben', note.message]);
  const remove = (cookie) => call(`contact/${items[0].id}`, { method: 'DELETE', cookie });
  assert.equal((await remove(customer.cookie)).status, 403);
  assert.equal((await remove(staff.cookie)).status, 200);
  assert.equal((await remove(staff.cookie)).status, 404);
  // Only the delete that worked is in the audit log
  const entry = { action: 'contact.deleted', actorId: staff.id, targetId: items[0].id };
  assert.equal(await db().auditLog.count({ where: entry }), 1);

  const old = { ...note, createdAt: new Date(Date.now() - 400 * 86_400_000) };
  const { id } = await db().contactMessage.create({ data: old });
  await service(require('../dist/common/cleanup.service').CleanupService).run();
  assert.equal(await db().contactMessage.findUnique({ where: { id } }), null);
});

test('deleting an account removes its contact messages only', async () => {
  const me = await makeUser('writer', 'CUSTOMER');
  const other = `other-${me.email}`;
  const write = (address) =>
    db().contactMessage.create({ data: { name: 'N', email: address, message: 'Hello there' } });
  // Capital letters in the typed address make no difference
  await write(me.email.toUpperCase());
  await write(other);
  assert.equal((await call('auth/delete', { cookie: me.cookie, body: { password } })).status, 200);
  const left = await db().contactMessage.findMany({ where: { email: { in: [me.email.toUpperCase(), other] } } });
  assert.deepEqual(
    left.map((message) => message.email),
    [other],
  );
});

test('passwords that are easy to guess are refused, old ones still sign in', async () => {
  const address = `easy-${email}`;
  for (const easy of ['password', 'Password123', 'P@ssw0rd!', '12345678', 'aaaaaaaa', 'qwertyuiop']) {
    const res = await call('auth/register', { body: { email: address, password: easy } });
    assert.equal(res.status, 400, easy);
    assert.match((await res.json()).errors.join(), /easy to guess/);
  }
  assert.equal(await db().user.count({ where: { email: address } }), 0);

  // An account from before this rule can sign in, but cannot choose another easy password
  const old = await require('bcryptjs').hash('password', 4);
  const user = await db().user.create({ data: { email: address, password: old, emailVerified: true } });
  const login = await call('auth/login', { body: { email: address, password: 'password' } });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const change = { currentPassword: 'password', newPassword: 'welcome2026' };
  assert.equal((await call('auth/password', { cookie, body: change })).status, 400);
  await call('auth/forgot', { body: { email: address } });
  while (!mails.some((mail) => mail.to === address)) await new Promise((resolve) => setTimeout(resolve, 20));
  const token = linkToken(address);
  assert.equal((await call('auth/reset', { body: { token, newPassword: 'letmein123' } })).status, 400);
  await db().authToken.deleteMany({ where: { userId: user.id } });
});

test('staff need two-factor login too, and are customers until then', async () => {
  const address = `staff2fa-${email}`;
  await call('auth/register', { body: { email: address, password } });
  await db().user.update({ where: { email: address }, data: { emailVerified: true, role: 'STAFF' } });
  const login = await call('auth/login', { body: { email: address, password } });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  process.env.REQUIRE_ADMIN_2FA = 'true';
  try {
    assert.equal((await (await call('auth/me', { cookie })).json()).needsTwoFactor, true);
    assert.equal((await call('contact', { cookie })).status, 403);
    await db().user.update({ where: { email: address }, data: { totpEnabled: true } });
    assert.equal((await call('contact', { cookie })).status, 200);
  } finally {
    delete process.env.REQUIRE_ADMIN_2FA;
  }
});

test('answers are not stored by browsers or proxies', async () => {
  for (const path of ['auth/me', 'health', 'no-such-route'])
    assert.equal((await call(path)).headers.get('cache-control'), 'no-store', path);
});

test('a known problem has its own code', async () => {
  const login = await call('auth/login', { body: { email: `nobody-${email}`, password } });
  assert.equal((await login.json()).code, 'WRONG_LOGIN');
  const link = await call('auth/reset', { body: { token: 'none', newPassword: password } });
  const { code, message } = await link.json();
  assert.deepEqual([code, message], ['BAD_LINK', 'This link is invalid or has expired']);
});
