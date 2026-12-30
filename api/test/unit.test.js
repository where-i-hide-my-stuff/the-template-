// Fast tests of small pieces, without a server or database
const { test } = require('node:test');
const assert = require('node:assert');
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

test('a request id with line breaks is replaced', () => {
  let id;
  const res = { setHeader: (_, value) => (id = value), on: () => {} };
  requestLog({ headers: { 'x-request-id': 'fake\nline' } }, res, () => {});
  assert.match(id, /^[0-9a-f-]{36}$/);
});

test('the website answers 404 for pages that do not exist', async () => {
  const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require('node:fs');
  const { join } = require('node:path');
  const { Module } = require('@nestjs/common');
  const { NestFactory } = require('@nestjs/core');
  const { serveWebsite } = require('../dist/common/website');
  const folder = mkdtempSync(join(require('node:os').tmpdir(), 'site-'));
  writeFileSync(join(folder, 'index.html'), '<div id="root"></div>');
  mkdirSync(join(folder, 'assets'));
  writeFileSync(join(folder, 'assets', 'index-1.js'), '1');
  class Empty {}
  Module({})(Empty);
  const app = await NestFactory.create(Empty, { logger: false });
  try {
    serveWebsite(app, folder);
    await app.listen(0, '127.0.0.1');
    const get = async (path) => fetch((await app.getUrl()) + path, { headers: { Accept: 'text/html' } });
    assert.equal((await get('/')).status, 200);
    const missing = await get('/no-such-page');
    assert.equal(missing.status, 404);
    // The website still opens, and shows its own "Page not found"
    assert.match(await missing.text(), /id="root"/);
    // Built files are kept by the browser, the page itself is always checked
    assert.match((await get('/assets/index-1.js')).headers.get('cache-control'), /immutable/);
    assert.equal((await get('/')).headers.get('cache-control'), 'no-cache');
    assert.match((await get('/api/none')).headers.get('content-type'), /json/);
  } finally {
    await app.close();
    rmSync(folder, { recursive: true });
  }
});

test('the general parts never use code of a feature', () => {
  const { readdirSync, readFileSync } = require('node:fs');
  const { dirname, relative, resolve } = require('node:path');
  const src = resolve(__dirname, '../src');
  const general = ['auth', 'common', 'database', 'mail', 'users'];
  const checked = [];
  for (const file of readdirSync(src, { recursive: true }).map((name) => name.replaceAll('\\', '/'))) {
    // app.ts and the start files connect everything, so they may use every folder
    if (!file.endsWith('.ts') || !file.includes('/')) continue;
    const folder = file.split('/')[0];
    const code = readFileSync(resolve(src, file), 'utf8');
    for (const [, path] of code.matchAll(/from '(\.[^']+)'/g)) {
      const used = relative(src, resolve(src, dirname(file), path)).split(/[\\/]/)[0];
      assert.ok(used === folder || general.includes(used), `${file} uses ${path}`);
      checked.push(path);
    }
  }
  assert.ok(checked.length > 50);
});
