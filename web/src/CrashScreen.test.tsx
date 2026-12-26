// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { CrashScreen } from './CrashScreen';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Broken(): never {
  throw new Error('secret detail');
}

test('a crash shows a message and a way out, not a blank page', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  render(
    <CrashScreen>
      <Broken />
    </CrashScreen>,
  );
  expect(screen.getByRole('alert').textContent).toContain('Something went wrong');
  expect(screen.getByRole('button', { name: 'Reload the page' })).toBeTruthy();
  expect(document.body.textContent).not.toContain('secret detail');
});

test('without a crash the page is shown as usual', () => {
  render(<CrashScreen>Hello</CrashScreen>);
  expect(screen.getByText('Hello')).toBeTruthy();
});
