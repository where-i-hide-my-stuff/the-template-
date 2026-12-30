// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Account } from './Account';
import { AuditLog } from './AuditLog';
import { Contact } from './Contact';
import { Messages } from './Messages';
import { changes, json, serve } from './test-helpers';
import { Users } from './Users';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('changing a user asks first', async () => {
  const user = { id: 2, email: 'b@example.com', role: 'STAFF', disabled: false };
  const sent = serve({ 'GET users?page=1': { items: [user], hasMore: false } });
  const ask = vi.fn(() => false);
  vi.stubGlobal('confirm', ask);
  render(<Users myEmail="a@example.com" />);
  fireEvent.click(await screen.findByRole('button', { name: 'Disable' }));
  fireEvent.change(screen.getByRole('combobox', { name: /Role of/ }), { target: { value: 'ADMIN' } });
  expect(ask).toHaveBeenCalledTimes(2);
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
    'GET users/audit?after=9': {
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

test('a failed sign out keeps you signed in and says so', async () => {
  let signedIn = false;
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.endsWith('auth/login')) signedIn = true;
    if (!signedIn && url.endsWith('auth/me')) return json({ message: 'Unauthorized' }, 401);
    if (url.endsWith('auth/register')) return json({ ok: true, confirmEmail: false });
    if (url.endsWith('auth/logout')) throw new TypeError('offline');
    if (url.endsWith('auth/me')) return json({ email: 'a@example.com', role: 'CUSTOMER' });
    return json({ items: [], hasMore: false });
  });
  document.body.innerHTML = '<div id="root"></div>';
  await import('./main');
  await screen.findByRole('button', { name: 'Sign in' });
  for (const [label, value] of [
    ['Email', 'a@example.com'],
    ['Password (8+ characters)', 'password12345'],
  ])
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  // No email to confirm, so it does not send people to their inbox
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
  expect((await screen.findByRole('status')).textContent).toBe('You can now sign in with this email.');
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Sign out on all devices' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/still signed in/);
  expect(screen.getByRole('button', { name: 'Sign out on all devices' })).toBeTruthy();
});
