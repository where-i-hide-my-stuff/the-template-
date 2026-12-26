// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Items } from './Items';
import { Orders } from './Orders';

const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status });
const item = (id: number, name: string) => ({ id, name, priceCents: 100, version: 0 });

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

test('a failed sign out keeps you signed in and says so', async () => {
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.endsWith('auth/logout')) throw new TypeError('offline');
    if (url.endsWith('auth/me')) return json({ email: 'a@example.com', role: 'CUSTOMER' });
    return json({ items: [], hasMore: false });
  });
  document.body.innerHTML = '<div id="root"></div>';
  await import('./main');
  fireEvent.click(await screen.findByRole('button', { name: 'Sign out on all devices' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/still signed in/);
  expect(screen.getByRole('button', { name: 'Sign out on all devices' })).toBeTruthy();
});
