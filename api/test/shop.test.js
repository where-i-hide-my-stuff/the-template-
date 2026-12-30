// Items and orders
const { test } = require('node:test');
const assert = require('node:assert');
const { orderTotal } = require('../dist/shop/orders/order.total');
const { call, db, mails, makeUser, password, service } = require('./helpers');

const delivery = { paymentMethod: 'CASH', customerName: 'Anna', phone: '+961 70 000 000', address: 'Main street 1' };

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

test('items: customers read, staff change them, and nobody overwrites a newer edit', async () => {
  const customer = await makeUser('reads', 'CUSTOMER');
  const { cookie } = await makeUser('changes', 'STAFF');
  const item = { name: 'Coffee', priceCents: 250 };
  assert.equal((await call('items', { cookie: customer.cookie })).status, 200);
  assert.equal((await call('items', { cookie: customer.cookie, body: item })).status, 403);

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
  // Delete needs the version too, so it cannot remove someone else's newer edit
  assert.equal((await call(path, { cookie, method: 'DELETE' })).status, 400);
  assert.equal((await call(`${path}?version=${made.version}`, { cookie, method: 'DELETE' })).status, 409);
  assert.equal((await call(`${path}?version=${made.version + 1}`, { cookie, method: 'DELETE' })).status, 200);
  assert.equal((await call(`${path}?version=0`, { cookie, method: 'DELETE' })).status, 404);
  assert.equal((await call('items', { cookie, body: { ...item, name: 'a\u0000b' } })).status, 400);
  assert.equal((await call(path, { cookie })).status, 404);
  assert.equal((await call('items/99999999999?version=0', { cookie, method: 'DELETE' })).status, 400);
});

test('orders: owners only, server prices, all or nothing', async () => {
  const anna = await makeUser('anna', 'CUSTOMER');
  const ben = await makeUser('ben', 'CUSTOMER');
  const staff = await makeUser('clerk', 'STAFF');
  const item = await db().item.create({ data: { name: 'Cake', priceCents: 400 } });
  const order = (lines, cookie = anna.cookie, requestId = require('node:crypto').randomUUID()) =>
    call('orders', { cookie, body: { ...delivery, lines, requestId } });

  assert.equal((await order([])).status, 400);
  assert.equal((await order([{ itemId: item.id, quantity: 1, priceCents: 1 }])).status, 400);
  assert.equal(
    (
      await order([
        { itemId: item.id, quantity: 1 },
        { itemId: item.id, quantity: 1 },
      ])
    ).status,
    400,
  );
  assert.equal(
    (
      await order([
        { itemId: item.id, quantity: 1 },
        { itemId: 2147483647, quantity: 1 },
      ])
    ).status,
    400,
  );
  assert.equal(await db().order.count({ where: { userId: anna.id } }), 0);

  const created = await order([{ itemId: item.id, quantity: 3 }]);
  assert.equal(created.status, 201);
  const { id, totalCents } = await created.json();
  assert.equal(totalCents, 1200);

  assert.equal((await call(`orders/${id}`, { cookie: anna.cookie })).status, 200);
  assert.equal((await call(`orders/${id}`, { cookie: ben.cookie })).status, 404);
  assert.equal((await (await call('orders', { cookie: ben.cookie })).json()).items.length, 0);
  assert.equal((await call(`orders/${id}`, { cookie: staff.cookie })).status, 200);

  const setStatus = (status, cookie = staff.cookie) =>
    call(`orders/${id}`, { method: 'PATCH', cookie, body: { status } });
  assert.equal((await setStatus('PAID', anna.cookie)).status, 403);
  assert.equal((await setStatus('PAID')).status, 200);
  assert.equal((await setStatus('PAID')).status, 409);
  assert.equal((await setStatus('CANCELLED')).status, 200);

  // Deleting the item keeps the old order readable
  await db().item.delete({ where: { id: item.id } });
  const kept = await (await call(`orders/${id}`, { cookie: anna.cookie })).json();
  assert.equal(kept.lines[0].name, 'Cake');
});

test('a repeated order request creates one order, also when sent at the same moment', async () => {
  const me = await makeUser('twice', 'CUSTOMER');
  const item = await db().item.create({ data: { name: 'Pie', priceCents: 100 } });
  const requestId = require('node:crypto').randomUUID();
  const send = (quantity) =>
    call('orders', { cookie: me.cookie, body: { ...delivery, requestId, lines: [{ itemId: item.id, quantity }] } });
  const ids = await Promise.all([send(1), send(1), send(1)].map(async (res) => (await (await res).json()).id));
  assert.equal(new Set(ids).size, 1);
  assert.equal((await (await send(1)).json()).id, ids[0]);
  assert.equal((await send(2)).status, 409);
  assert.equal(await db().order.count({ where: { userId: me.id } }), 1);
});

test('customers cancel only their own new orders; large totals work', async () => {
  const me = await makeUser('cancel', 'CUSTOMER');
  const other = await makeUser('other', 'CUSTOMER');
  const item = await db().item.create({ data: { name: 'Car', priceCents: 900_000_000_000 } });
  const requestId = require('node:crypto').randomUUID();
  const body = { ...delivery, requestId, lines: [{ itemId: item.id, quantity: 2 }] };
  const order = await (await call('orders', { cookie: me.cookie, body })).json();
  assert.equal(order.totalCents, 1_800_000_000_000);
  const cancel = (cookie) => call(`orders/${order.id}/cancel`, { cookie, body: {} });
  assert.equal((await cancel(other.cookie)).status, 404);
  assert.equal((await cancel(me.cookie)).status, 200);
  assert.equal((await cancel(me.cookie)).status, 409);
});

test('item changes are audited', async () => {
  const items = service(require('../dist/shop/items/items.service').ItemsService);
  const item = await items.create(7, { name: 'Audited', priceCents: 1 });
  await items.remove(7, item.id);
  assert.equal(
    await db().auditLog.count({ where: { actorId: 7, targetId: item.id, action: { startsWith: 'item.' } } }),
    2,
  );
});

test('an item version that is too large is refused as invalid input', async () => {
  const staff = await makeUser('version', 'STAFF');
  const item = await (await call('items', { cookie: staff.cookie, body: { name: 'V', priceCents: 1 } })).json();
  const body = { name: 'V', priceCents: 1, version: 9999999999 };
  assert.equal((await call(`items/${item.id}`, { method: 'PATCH', cookie: staff.cookie, body })).status, 400);
});

test('a price that is too high gets a readable error', async () => {
  const boss = await makeUser('pricey', 'STAFF');
  const pricey = await call('items', { cookie: boss.cookie, body: { name: 'P', priceCents: 1e15 } });
  assert.deepEqual((await pricey.json()).errors, ['The price is too high']);
});

test('orders keep delivery details, email both sides, and forget the person when the account is deleted', async () => {
  const me = await makeUser('buyer', 'CUSTOMER');
  const item = await db().item.create({ data: { name: 'Tea', priceCents: 150 } });
  const order = (extra, headers) => {
    const requestId = require('node:crypto').randomUUID();
    const body = { ...delivery, requestId, lines: [{ itemId: item.id, quantity: 2 }], ...extra };
    return call('orders', { cookie: me.cookie, body, headers });
  };
  for (const bad of [{ phone: 'call me' }, { address: '  ' }, { note: 'a\u0000b' }, { paymentMethod: 'CARD' }])
    assert.equal((await order(bad)).status, 400, JSON.stringify(bad));
  assert.equal((await order({ paymentMethod: 'TRANSFER' })).status, 400); // not offered

  process.env.PAYMENT_TRANSFER_INSTRUCTIONS = 'Send to 00 000 000';
  process.env.ORDER_EMAIL = 'shop@example.com';
  const info = await (await call('orders/payment-info', { cookie: me.cookie })).json();
  assert.equal(info.transferInstructions, 'Send to 00 000 000');
  const extra = { paymentMethod: 'TRANSFER', paymentReference: 'T-1', note: ' Ring twice ' };
  const sent = await order(extra, { 'Accept-Language': 'ar' });
  delete process.env.PAYMENT_TRANSFER_INSTRUCTIONS;
  delete process.env.ORDER_EMAIL;
  assert.equal(sent.status, 201);
  const saved = await sent.json();
  assert.equal(saved.note, 'Ring twice');
  assert.equal(saved.paymentReference, 'T-1');
  // The customer's email is in their language, the shop's is not
  assert.match(mails.findLast((mail) => mail.to === me.email).text, /شكرًا.*\$3\.00/);
  assert.equal(mails.findLast((mail) => mail.to === 'shop@example.com').subject, `New order #${saved.id}`);

  // An open order blocks deletion
  assert.equal((await call('auth/delete', { cookie: me.cookie, body: { password } })).status, 400);
  assert.ok((await call(`orders/${saved.id}/cancel`, { cookie: me.cookie, body: {} })).ok);
  assert.equal((await call('auth/delete', { cookie: me.cookie, body: { password } })).status, 200);
  const left = await db().order.findUnique({ where: { id: saved.id } });
  assert.deepEqual(
    [left.customerName, left.phone, left.address, left.note, left.paymentReference],
    [null, null, null, null, null],
  );
  assert.equal(left.totalCents, 300n);
});

test('item pictures: staff only, real pictures only, up to 2 MB', async () => {
  const staff = await makeUser('photos', 'STAFF');
  const customer = await makeUser('looker', 'CUSTOMER');
  const item = await (await call('items', { cookie: staff.cookie, body: { name: 'Pic', priceCents: 1 } })).json();
  assert.equal(item.imageVersion, null);
  const path = `items/${item.id}/image`;
  const png = (size) => Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(size - 8, 7)]);
  const put = (data, cookie = staff.cookie, to = path) =>
    call(to, { method: 'PUT', cookie, body: { data: data.toString('base64') } });
  const full = png(2 * 1024 * 1024);

  assert.equal((await call(path, { cookie: customer.cookie })).status, 404);
  assert.equal((await put(png(100), customer.cookie)).status, 403);
  assert.equal((await put(Buffer.from('<svg onload="alert(1)">'))).status, 400);
  assert.equal((await put(png(2 * 1024 * 1024 + 1))).status, 400);
  assert.equal((await put(png(100), staff.cookie, 'items/2147483647/image')).status, 404);
  assert.equal((await put(full)).status, 200);

  const shown = await call(path, { cookie: customer.cookie });
  assert.equal(shown.headers.get('content-type'), 'image/png');
  assert.equal(shown.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(Buffer.from(await shown.arrayBuffer()).equals(full));
  // The version tells browsers when to load the picture again, also after an edit
  const edited = await call(`items/${item.id}`, {
    method: 'PATCH',
    cookie: staff.cookie,
    body: { name: 'Pic 2', priceCents: 2, version: 0 },
  });
  assert.ok((await edited.json()).imageVersion > 0);
  // Other routes still refuse large bodies
  const large = await call('contact', { body: { name: 'x'.repeat(200_000) } });
  assert.equal(large.status, 413);

  assert.equal((await call(path, { method: 'DELETE', cookie: customer.cookie })).status, 403);
  assert.equal((await call(path, { method: 'DELETE', cookie: staff.cookie })).status, 200);
  assert.equal((await call(path, { cookie: customer.cookie })).status, 404);
  assert.ok((await db().auditLog.count({ where: { actorId: staff.id, action: { startsWith: 'item.image' } } })) >= 2);
});

test('visitors see items and pictures without signing in, and nothing more', async () => {
  const staff = await makeUser('shopkeeper', 'STAFF');
  const body = { name: 'Window', priceCents: 700 };
  const item = await (await call('items', { cookie: staff.cookie, body })).json();
  const data = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(50, 7)]).toString('base64');
  assert.equal(
    (await call(`items/${item.id}/image`, { method: 'PUT', cookie: staff.cookie, body: { data } })).status,
    200,
  );

  assert.equal((await call('items')).status, 200);
  const seen = await (await call(`items/${item.id}`)).json();
  assert.equal(seen.name, 'Window');
  assert.equal((await call(`items/${item.id}/image`)).status, 200);
  // An old or broken cookie must not hide the shop
  assert.equal((await call('items', { cookie: 'token=broken' })).status, 200);

  const path = `items/${item.id}`;
  assert.equal((await call('items', { body })).status, 401);
  assert.equal((await call(path, { method: 'PATCH', body: { ...body, version: 0 } })).status, 401);
  assert.equal((await call(`${path}?version=0`, { method: 'DELETE' })).status, 401);
  assert.equal((await call(`${path}/image`, { method: 'PUT', body: { data } })).status, 401);
  assert.equal((await call(`${path}/image`, { method: 'DELETE' })).status, 401);
  assert.equal((await call('orders')).status, 401);
  assert.equal((await call('orders/payment-info')).status, 401);
});

test('delivered: cash goes straight there, a transfer is paid first, and it is final', async () => {
  const staff = await makeUser('courier', 'STAFF');
  const buyer = await makeUser('buyer', 'CUSTOMER');
  const { id: userId } = await db().user.findUniqueOrThrow({ where: { email: buyer.email } });
  const make = (paymentMethod) => db().order.create({ data: { userId, totalCents: 100, paymentMethod } });
  const move = async (order, status, cookie = staff.cookie) =>
    (await call(`orders/${order.id}`, { cookie, body: { status }, method: 'PATCH' })).status;

  const cash = await make('CASH');
  assert.equal(await move(cash, 'DELIVERED', buyer.cookie), 403);
  assert.equal(await move(cash, 'DELIVERED'), 200);
  for (const status of ['PAID', 'CANCELLED', 'DELIVERED']) assert.equal(await move(cash, status), 409, status);

  const transfer = await make('TRANSFER');
  assert.equal(await move(transfer, 'DELIVERED'), 409);
  assert.equal(await move(transfer, 'PAID'), 200);
  // Paid but not delivered is still open
  const erase = () => call('auth/delete', { cookie: buyer.cookie, body: { password } });
  assert.equal((await erase()).status, 400);
  assert.equal(await move(transfer, 'DELIVERED'), 200);
  assert.equal((await erase()).status, 200);
});

test('staff without two-factor login see only their own orders', async () => {
  const staff = await makeUser('no2fa', 'STAFF');
  const buyer = await makeUser('someone', 'CUSTOMER');
  await db().order.create({ data: { userId: buyer.id, totalCents: 100 } });
  const seen = async () => (await (await call('orders', { cookie: staff.cookie })).json()).items.length;
  assert.ok((await seen()) > 0);
  process.env.REQUIRE_ADMIN_2FA = 'true';
  try {
    assert.equal(await seen(), 0);
  } finally {
    delete process.env.REQUIRE_ADMIN_2FA;
  }
});

test('the database itself refuses impossible prices and quantities', async () => {
  const { id: userId } = await makeUser('numbers', 'CUSTOMER');
  const order = (totalCents, line) => () =>
    db().order.create({ data: { userId, totalCents, lines: { create: [{ name: 'x', ...line }] } } });
  await assert.rejects(db().item.create({ data: { name: 'x', priceCents: -1 } }), /Item_priceCents_check/);
  await assert.rejects(order(-1, { priceCents: 1, quantity: 1 }), /Order_totalCents_check/);
  await assert.rejects(order(1, { priceCents: -1, quantity: 1 }), /OrderLine_priceCents_check/);
  await assert.rejects(order(1, { priceCents: 1, quantity: 0 }), /OrderLine_quantity_check/);
});

test('lists continue after the last row, also when rows were deleted', async () => {
  const items = service(require('../dist/shop/items/items.service').ItemsService);
  const made = [];
  for (const name of ['a', 'b', 'c', 'd']) made.push(await items.create(7, { name: `after-${name}`, priceCents: 1 }));
  const read = async (after) => (await call(`items?limit=2&after=${after}`)).json();
  const first = await read(made[0].id - 1);
  assert.deepEqual(
    first.items.map((item) => item.id),
    [made[0].id, made[1].id],
  );
  assert.equal(first.hasMore, true);
  // With page numbers, deleting an earlier row would skip one
  await items.remove(7, made[1].id, 0);
  assert.deepEqual(
    (await read(made[1].id)).items.map((item) => item.id),
    [made[2].id, made[3].id],
  );
  assert.equal((await call('items?after=x')).status, 400);

  // Continuing a list never shows the orders of someone else
  const me = await makeUser('after', 'CUSTOMER');
  assert.deepEqual((await (await call('orders?after=2147483647', { cookie: me.cookie })).json()).items, []);
});
