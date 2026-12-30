// Starts the app once for a test file. Needs a migrated test database in TEST_DATABASE_URL
const { before, after } = require('node:test');

if (!process.env.TEST_DATABASE_URL) throw new Error('Set TEST_DATABASE_URL');
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
Object.assign(process.env, {
  JWT_SECRET: 'test-only-secret-0123456789abcdefghij',
  SMTP_URL: '', // never send real email from tests
  REQUIRE_EMAIL_VERIFICATION: 'true',
  RATE_LIMIT: '100',
  DB_TIMEOUT_MS: '2000',
  TRUST_PROXY: '1', // lets each test use its own IP, so rate limits do not leak between tests
});

const email = `t${Date.now()}@example.com`;
const password = 'green-kettle-42';
const mails = [];
let app, url;
let ips = 0;

before(async () => {
  app = await require('../dist/app').createApp();
  service(require('../dist/mail/mail.service').MailService).send = (to, subject, text) =>
    mails.push({ to, subject, text });
  await app.listen(0, '127.0.0.1');
  url = (await app.getUrl()) + '/api/v1/';
});
after(() => app.close());

const address = () => url;
const service = (type) => app.get(type);
const db = () => service(require('../dist/database/prisma.service').PrismaService);
const linkToken = (to) => mails.findLast((mail) => mail.to === to).text.match(/#\w+=([\w-]+)/)[1];

const call = (path, { body, cookie, headers, method } = {}) =>
  fetch(url + path, {
    method: method ?? (body ? 'POST' : 'GET'),
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': `10.0.${Math.floor(ips / 250)}.${ips++ % 250}`,
      ...(cookie && { Cookie: cookie }),
      ...headers,
    },
    body: body && JSON.stringify(body),
  });

const login = (who, pass) => call('auth/login', { body: { email: who, password: pass } });
const cookieOf = (res) => res.headers.get('set-cookie').split(';')[0];

// Creates a user directly, so tests stay under the register rate limit
async function makeUser(name, role) {
  const who = `${name}-${Date.now()}@example.com`;
  const { hash } = require('bcryptjs');
  const user = await db().user.create({
    data: { email: who, password: await hash(password, 4), role, emailVerified: true },
  });
  const token = await service(require('@nestjs/jwt').JwtService).signAsync({ sub: user.id, v: 0 });
  return { id: user.id, email: who, cookie: `token=${token}` };
}

module.exports = { address, call, cookieOf, db, email, linkToken, login, mails, makeUser, password, service };
