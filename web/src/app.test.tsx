// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Account } from './Account';
import { AuditLog } from './AuditLog';
import { Contact } from './Contact';
import { Items } from './Items';
import { Messages } from './Messages';
import { Orders } from './Orders';
import { Users } from './Users';

// The test browser cannot read pictures
vi.mock('./picture', () => ({ pictureData: async () => 'cGljdHVyZQ==' }));

const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status });
const item = (id: number, name: string) => ({ id, name, priceCents: 100, version: 0, imageVersion: null });

// Two pages of items, one item on each
const twoPages = async (url: string) => {
  if (url.includes('orders')) return json({ items: [], hasMore: false });
  const second = url.includes('page=2');
  return json({ items: [second ? item(2, 'Second') : item(1, 'First')], hasMore: !second });
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('the item list can reach the next page', async () => {
  vi.stubGlobal('fetch', twoPages);
  render(<Items canEdit={false} />);
  await screen.findByText(/First/);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(await screen.findByText(/Second/)).toBeTruthy();
});

test('the order form offers items from every page', async () => {
  vi.stubGlobal('fetch', twoPages);
  render(<Orders isStaff={false} />);
  fireEvent.focus(screen.getByRole('combobox', { name: 'Item' }));
  expect(await screen.findByRole('option', { name: 'Second' })).toBeTruthy();
});

// Answers from a list of 'METHOD path' replies and remembers what was sent
function serve(replies: Record<string, object>) {
  const sent: { route: string; body?: Record<string, unknown> }[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const route = `${init?.method ?? 'GET'} ${url.replace('/api/v1/', '')}`;
    sent.push({ route, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    return json(replies[route] ?? { items: [], hasMore: false });
  });
  return sent;
}
const changes = (sent: { route: string }[]) => sent.filter(({ route }) => !route.startsWith('GET'));

test('a slow answer for an earlier page does not replace the current page', async () => {
  let releaseSecond = () => {};
  vi.stubGlobal('fetch', async (url: string) => {
    const page = Number(url.match(/page=(\d)/)![1]);
    if (page === 2) await new Promise<void>((resolve) => (releaseSecond = resolve));
    return json({ items: [item(page, `Item of page ${page}`)], hasMore: page < 3 });
  });
  render(<Items canEdit={false} />);
  await screen.findByText(/page 1/);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await screen.findByText(/page 3/);
  releaseSecond();
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(screen.getByText(/page 3/)).toBeTruthy();
});

test('edit moves to the form, and cancel leaves it', async () => {
  serve({ 'GET items?page=1': { items: [item(1, 'Lamp')], hasMore: false } });
  render(<Items canEdit />);
  const edit = await screen.findByRole('button', { name: 'Edit Lamp' });
  expect(screen.getByText(/\$1\.00/)).toBeTruthy();
  fireEvent.click(edit);
  const name = screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' });
  expect(name.value).toBe('Lamp');
  expect(document.activeElement).toBe(name);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByRole('button', { name: 'Add item' })).toBeTruthy();
  expect(document.activeElement).toBe(edit);
});

test('a placed order is confirmed and the form is emptied', async () => {
  const sent = serve({
    'GET items?page=1&limit=100': { items: [item(1, 'Lamp')], hasMore: false },
    'POST orders': { id: 7 },
  });
  render(<Orders isStaff={false} />);
  const select = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Item' });
  fireEvent.focus(select);
  await screen.findByRole('option', { name: 'Lamp' });
  fireEvent.change(select, { target: { value: '1' } });
  for (const [name, value] of [
    ['Your name', 'Anna'],
    ['Phone number', '+961 70 000 000'],
    ['Delivery address', 'Main street 1'],
  ])
    fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Place order' }));
  expect(await screen.findByText('Order #7 placed.')).toBeTruthy();
  expect(select.value).toBe('');
  expect(changes(sent)[0]).toMatchObject({
    body: { customerName: 'Anna', address: 'Main street 1', paymentMethod: 'CASH' },
  });
});

test('changing users and orders asks first', async () => {
  const user = { id: 2, email: 'b@example.com', role: 'STAFF', disabled: false };
  const order = { id: 3, status: 'PAID', totalCents: 100, lines: [] };
  const sent = serve({
    'GET users?page=1': { items: [user], hasMore: false },
    'GET orders?page=1': { items: [order], hasMore: false },
  });
  const ask = vi.fn(() => false);
  vi.stubGlobal('confirm', ask);
  render(<Users myEmail="a@example.com" />);
  render(<Orders isStaff />);
  fireEvent.click(await screen.findByRole('button', { name: 'Disable' }));
  fireEvent.change(screen.getByRole('combobox', { name: /Role of/ }), { target: { value: 'ADMIN' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel order' }));
  expect(ask).toHaveBeenCalledTimes(3);
  expect(changes(sent)).toEqual([]);
  ask.mockReturnValue(true);
  fireEvent.click(screen.getByRole('button', { name: 'Disable' }));
  await vi.waitFor(() => expect(changes(sent)).toEqual([{ route: 'PATCH users/2', body: { disabled: true } }]));
});

test('the audit log shows who did what, page by page', async () => {
  const entry = { id: 9, action: 'item.deleted', actorId: 4, actorEmail: 'a@example.com', targetId: 12 };
  const createdAt = '2026-01-02T10:00:00.000Z';
  serve({
    'GET users/audit?page=1': { items: [{ ...entry, createdAt }], hasMore: true },
    'GET users/audit?page=2': {
      items: [{ ...entry, id: 8, action: 'login', actorEmail: null, createdAt }],
      hasMore: false,
    },
  });
  render(<AuditLog />);
  // Loaded only when someone wants to see it
  expect(screen.queryByText(/item\.deleted/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Show audit log' }));
  const row = await screen.findByText(/item\.deleted/);
  expect(row.textContent).toMatch(/a@example\.com/);
  expect(row.textContent).toMatch(/#12/);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect((await screen.findByText(/login/)).textContent).toMatch(/user #4/);
});

test('two-factor login can be turned off', async () => {
  const sent = serve({ 'POST auth/2fa/disable': { ok: true } });
  vi.stubGlobal('confirm', () => true);
  const changed = vi.fn(async () => {});
  render(<Account twoFactor onTwoFactorChange={changed} />);
  expect(screen.queryByRole('button', { name: 'Get a key' })).toBeNull();
  const form = screen.getByRole('button', { name: 'Turn off' }).closest('form')!;
  fireEvent.change(form.querySelector('[name=password]')!, { target: { value: 'secret-1' } });
  fireEvent.change(form.querySelector('[name=code]')!, { target: { value: '123456' } });
  fireEvent.submit(form);
  await vi.waitFor(() => expect(changed).toHaveBeenCalled());
  expect(changes(sent)).toEqual([{ route: 'POST auth/2fa/disable', body: { password: 'secret-1', code: '123456' } }]);
});

const choosePicture = () => {
  const files = [new File(['picture'], 'lamp.png', { type: 'image/png' })];
  fireEvent.change(screen.getByLabelText(/^Picture/), { target: { files } });
};

test('an item is added with its picture, and pictures are shown', async () => {
  const sent = serve({
    'GET items?page=1': { items: [{ ...item(1, 'Lamp'), imageVersion: 5 }], hasMore: false },
    'POST items': item(2, 'Chair'),
  });
  render(<Items canEdit />);
  expect((await screen.findByRole('img', { name: 'Lamp' })).getAttribute('src')).toBe('/api/v1/items/1/image?v=5');
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Chair' } });
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '2.50' } });
  choosePicture();
  fireEvent.submit(screen.getByRole('button', { name: 'Add item' }).closest('form')!);
  await vi.waitFor(() =>
    expect(changes(sent)).toEqual([
      { route: 'POST items', body: { name: 'Chair', priceCents: 250 } },
      { route: 'PUT items/2/image', body: { data: 'cGljdHVyZQ==' } },
    ]),
  );
});

test('when only the picture fails, trying again does not add the item twice', async () => {
  const routes: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const route = `${init?.method} ${url.replace('/api/v1/', '')}`;
    if (!route.startsWith('GET')) routes.push(route);
    if (route.startsWith('PUT')) return json({ message: 'Try later' }, 500);
    return json(route.startsWith('GET') ? { items: [], hasMore: false } : item(2, 'Chair'));
  });
  render(<Items canEdit />);
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Chair' } });
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '1' } });
  choosePicture();
  fireEvent.submit(screen.getByRole('button', { name: 'Add item' }).closest('form')!);
  expect((await screen.findByRole('alert')).textContent).toMatch(/item was saved, but not its picture: Try later/);
  fireEvent.submit(screen.getByRole('button', { name: 'Save' }).closest('form')!);
  await vi.waitFor(() => expect(routes).toEqual(['POST items', 'PUT items/2/image', 'PATCH items/2']));
});

test('a contact message is sent once and confirmed', async () => {
  const sent = serve({ 'POST contact': { ok: true } });
  render(<Contact />);
  const values = { 'Your name': 'Anna', 'Your email': 'anna@example.com', Message: 'Are you open?' };
  for (const [name, value] of Object.entries(values))
    fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } });
  const form = screen.getByRole('button', { name: 'Send message' }).closest('form')!;
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(await screen.findByText('Thank you. We got your message.')).toBeTruthy();
  const body = { name: 'Anna', email: 'anna@example.com', message: 'Are you open?', website: '' };
  expect(changes(sent)).toEqual([{ route: 'POST contact', body }]);
});

test('staff read messages, and deleting one asks first', async () => {
  const message = { id: 4, name: 'Anna', email: 'anna@example.com', message: 'Are you open?' };
  const sent = serve({
    'GET contact?page=1': { items: [{ ...message, createdAt: '2026-01-02T10:00:00.000Z' }], hasMore: false },
  });
  const ask = vi.fn(() => false);
  vi.stubGlobal('confirm', ask);
  render(<Messages />);
  expect(await screen.findByText('Are you open?')).toBeTruthy();
  const button = screen.getByRole('button', { name: 'Delete the message from Anna' });
  fireEvent.click(button);
  expect(ask).toHaveBeenCalledTimes(1);
  expect(changes(sent)).toEqual([]);
  ask.mockReturnValue(true);
  fireEvent.click(button);
  await vi.waitFor(() => expect(changes(sent)).toMatchObject([{ route: 'DELETE contact/4' }]));
});

// Last: it starts the whole app, which stays on the page
test('visitors see the items, and a failed sign out keeps you signed in and says so', async () => {
  let signedIn = false;
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.endsWith('auth/login')) signedIn = true;
    if (!signedIn && url.endsWith('auth/me')) return json({ message: 'Unauthorized' }, 401);
    if (!signedIn && url.includes('items')) return json({ items: [item(1, 'Lamp')], hasMore: false });
    if (url.endsWith('auth/logout')) throw new TypeError('offline');
    if (url.endsWith('auth/me')) return json({ email: 'a@example.com', role: 'CUSTOMER' });
    return json({ items: [], hasMore: false });
  });
  document.body.innerHTML = '<div id="root"></div>';
  await import('./main');
  expect(await screen.findByText(/Lamp/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Edit Lamp' })).toBeNull();
  for (const [label, value] of [
    ['Email', 'a@example.com'],
    ['Password (8+ characters)', 'password12345'],
  ])
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Sign out on all devices' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/still signed in/);
  expect(screen.getByRole('button', { name: 'Sign out on all devices' })).toBeTruthy();
});
