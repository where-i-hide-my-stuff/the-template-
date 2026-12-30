// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Dashboard } from './Dashboard';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  location.hash = '';
});

test('one tab shows at a time, and typed text survives a change of tab', async () => {
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ items: [], hasMore: false })));
  const user = { email: 'a@example.com', role: 'CUSTOMER' as const, twoFactor: false, needsTwoFactor: false };
  render(<Dashboard user={user} error="" onSignOut={() => {}} reloadUser={async () => {}} />);
  const open = async (name: string) => {
    fireEvent.click(screen.getByRole('link', { name }));
    await vi.waitFor(() => expect(screen.getByRole('link', { name }).getAttribute('aria-current')).toBe('page'));
  };
  expect(screen.queryByRole('link', { name: 'Users' })).toBeNull();
  await open('Contact');
  fireEvent.change(screen.getByRole('textbox', { name: 'Message' }), { target: { value: 'Half written' } });
  await open('Account');
  expect(screen.queryByRole('textbox', { name: 'Message' })).toBeNull();
  await open('Contact');
  expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Message' }).value).toBe('Half written');
});
