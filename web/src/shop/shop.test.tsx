// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { changes, json, serve } from '../test-helpers';
import { Items } from './Items';
import { Orders } from './Orders';

// The test browser cannot read pictures
vi.mock('./picture', () => ({ pictureData: async () => 'cGljdHVyZQ==' }));

const item = (id: number, name: string) => ({ id, name, priceCents: 100, version: 0, imageVersion: null });

// Two pages of items, one item on each
const twoPages = async (url: string) => {
  if (url.includes('orders')) return json({ items: [], hasMore: false });
  const second = url.includes('after=1');
  return json({ items: [second ? item(2, 'Second') : item(1, 'First')], hasMore: !second });
};

const choosePicture = () => {
  const files = [new File(['picture'], 'lamp.png', { type: 'image/png' })];
  fireEvent.change(screen.getByLabelText(/^Picture/), { target: { files } });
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
  expect(await screen.findByRole('option', { name: 'Second ($1.00)' })).toBeTruthy();
});

test('a slow answer for an earlier page does not replace the current page', async () => {
  let releaseSecond = () => {};
  vi.stubGlobal('fetch', async (url: string) => {
    // Item 1 is on page 1, so the page after it is page 2
    const page = Number(url.match(/after=(\d)/)?.[1] ?? 0) + 1;
    if (page === 2) await new Promise<void>((resolve) => (releaseSecond = resolve));
    return json({ items: [item(page, `Item of page ${page}`)], hasMore: page < 3 });
  });
  render(<Items canEdit={false} />);
  await screen.findByText(/page 1/);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  // Pressed twice before page 2 arrives: must not skip a page
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
  releaseSecond();
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(screen.getByText(/page 1/)).toBeTruthy();
  expect(screen.queryByText(/page 2/)).toBeNull();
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
  await screen.findByRole('option', { name: 'Lamp ($1.00)' });
  fireEvent.change(select, { target: { value: '1' } });
  // The price is known before ordering
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Quantity' }), { target: { value: '3' } });
  expect(screen.getByText('Total: $3.00')).toBeTruthy();
  for (const [name, value] of [
    ['Your name', 'Anna'],
    ['Phone number', '+961 70 000 000'],
    ['Delivery address', 'Main street 1'],
  ])
    fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: 'Place order' }));
  expect(await screen.findByText('Order #7 placed.')).toBeTruthy();
  expect(select.value).toBe('');
  expect(screen.queryByText(/^Total/)).toBeNull();
  expect(changes(sent)[0]).toMatchObject({
    body: { customerName: 'Anna', address: 'Main street 1', paymentMethod: 'CASH' },
  });
});

test('one order can hold several items, and the same item twice is one line', async () => {
  const sent = serve({
    'GET items?page=1&limit=100': { items: [item(1, 'Lamp'), item(2, 'Desk')], hasMore: false },
    'POST orders': { id: 8 },
  });
  render(<Orders isStaff={false} />);
  const add = screen.getByRole('button', { name: 'Add another item' });
  for (let i = 0; i < 3; i++) fireEvent.click(add);
  fireEvent.focus(screen.getByRole('combobox', { name: 'Item' }));
  await screen.findAllByRole('option', { name: 'Desk ($1.00)' });
  const choose = (name: string, value: string) =>
    fireEvent.change(screen.getByRole('combobox', { name }), { target: { value } });
  choose('Item', '1');
  choose('Item 2', '2');
  choose('Item 3', '1');
  fireEvent.change(screen.getByRole('spinbutton', { name: 'Quantity 3' }), { target: { value: '2' } });
  expect(screen.getByText('Total: $4.00')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Remove item 4' }));
  expect(document.activeElement).toBe(add);
  fireEvent.submit(add.closest('form')!);
  expect(await screen.findByText('Order #8 placed.')).toBeTruthy();
  expect(changes(sent)[0]).toMatchObject({
    body: {
      lines: [
        { itemId: 1, quantity: 3 },
        { itemId: 2, quantity: 1 },
      ],
    },
  });
  // Empty again, with one row
  expect(screen.getAllByRole('combobox')).toHaveLength(1);
});

test('cancelling an order asks first', async () => {
  const order = { id: 3, status: 'PAID', totalCents: 100, lines: [] };
  const sent = serve({ 'GET orders?page=1': { items: [order], hasMore: false } });
  const ask = vi.fn(() => false);
  vi.stubGlobal('confirm', ask);
  render(<Orders isStaff />);
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel order' }));
  expect(ask).toHaveBeenCalledTimes(1);
  expect(changes(sent)).toEqual([]);
  ask.mockReturnValue(true);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel order' }));
  await vi.waitFor(() => expect(changes(sent)).toEqual([{ route: 'PATCH orders/3', body: { status: 'CANCELLED' } }]));
});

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

// Last: it starts the whole app, which stays on the page
test('visitors see the items without signing in', async () => {
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.endsWith('auth/me')) return json({ message: 'Unauthorized' }, 401);
    return json({ items: url.includes('items') ? [item(1, 'Lamp')] : [], hasMore: false });
  });
  document.body.innerHTML = '<div id="root"></div>';
  await import('../main');
  expect(await screen.findByText(/Lamp/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Edit Lamp' })).toBeNull();
});
