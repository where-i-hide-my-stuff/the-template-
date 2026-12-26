// Fast tests of small pieces, without a server or database
const { test } = require('node:test');
const assert = require('node:assert');
const { orderTotal } = require('../dist/orders/order.total');
const { requestLog } = require('../dist/common/request-log');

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

test('a failed email is tried again', async () => {
  const { MailService } = require('../dist/mail/mail.service');
  const mail = new MailService();
  let tries = 0;
  mail.retryDelays = [1, 1];
  mail.transport = {
    sendMail: async () => {
      if (++tries < 3) throw new Error('service down');
    },
  };
  await mail.deliver('a@example.com', 'Hi', 'text');
  assert.equal(tries, 3);
});
