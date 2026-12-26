// Fast tests of small pieces, without a server or database
const { test } = require('node:test');
const assert = require('node:assert');
const { orderTotal } = require('../dist/orders/order.total');
const { requestLog } = require('../dist/common/request-log');
const { wholeNumber, trueOrFalse } = require('../dist/common/settings');

test('settings: blank means the default, and nonsense stops the start', () => {
  const read = (value) => {
    process.env.TEST_SETTING = value;
    return wholeNumber('TEST_SETTING', 30, 1);
  };
  delete process.env.TEST_SETTING;
  assert.equal(wholeNumber('TEST_SETTING', 30, 1), 30);
  assert.equal(read(''), 30);
  assert.equal(read('5'), 5);
  for (const bad of ['true', '0', '-1', '1.5', '10m']) assert.throws(() => read(bad), /TEST_SETTING/);
  process.env.TEST_SETTING = 'yes';
  assert.throws(() => trueOrFalse('TEST_SETTING', true), /TEST_SETTING/);
  process.env.TEST_SETTING = 'false';
  assert.equal(trueOrFalse('TEST_SETTING', true), false);
  process.env.TEST_SETTING = '';
  assert.equal(trueOrFalse('TEST_SETTING', true), true);
  delete process.env.TEST_SETTING;
});

// Runs with these settings, then puts the old ones back. undefined removes a setting
function withSettings(settings, run) {
  const old = Object.fromEntries(Object.keys(settings).map((name) => [name, process.env[name]]));
  const apply = (values) => {
    for (const [name, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  };
  apply(settings);
  try {
    return run();
  } finally {
    apply(old);
  }
}

test('without a database address the app does not start', () => {
  const { PrismaService } = require('../dist/database/prisma.service');
  for (const DATABASE_URL of [undefined, '', '  '])
    withSettings({ DATABASE_URL }, () => assert.throws(() => new PrismaService(), /DATABASE_URL/));
});

test('a live site that confirms emails does not start without an email service', () => {
  const { MailService } = require('../dist/mail/mail.service');
  const start = (settings) => withSettings(settings, () => new MailService());
  const live = {
    NODE_ENV: 'production',
    REQUIRE_EMAIL_VERIFICATION: undefined,
    SMTP_URL: 'smtp://localhost:2525',
    MAIL_FROM: 'Shop <shop@example.com>',
  };
  assert.throws(() => start({ ...live, SMTP_URL: '' }), /SMTP_URL/);
  assert.throws(() => start({ ...live, MAIL_FROM: undefined }), /MAIL_FROM/);
  assert.ok(start(live));
  assert.ok(start({ ...live, SMTP_URL: '', REQUIRE_EMAIL_VERIFICATION: 'false' }));
  assert.ok(start({ ...live, SMTP_URL: '', MAIL_FROM: undefined, NODE_ENV: 'development' }));
});

test('order total is price times quantity, in cents', () => {
  assert.equal(orderTotal([]), 0);
  assert.equal(
    orderTotal([
      { priceCents: 250, quantity: 2 },
      { priceCents: 99, quantity: 1 },
    ]),
    599,
  );
});

test('a request id with line breaks is replaced', () => {
  let id;
  const res = { setHeader: (_, value) => (id = value), on: () => {} };
  requestLog({ headers: { 'x-request-id': 'fake\nline' } }, res, () => {});
  assert.match(id, /^[0-9a-f-]{36}$/);
});
