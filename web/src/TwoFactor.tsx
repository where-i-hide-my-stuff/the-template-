import { FormEvent, useState } from 'react';
import { api } from './api';
import { useBusy } from './useBusy';

type Props = { on: boolean; onChange: () => Promise<unknown> };

export function TwoFactor({ on, onChange }: Props) {
  const [secret, setSecret] = useState('');
  const [codes, setCodes] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, once] = useBusy();

  function send<T>(e: FormEvent<HTMLFormElement>, path: string, done: (data: T) => unknown) {
    e.preventDefault();
    const form = e.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    once(async () => {
      setError('');
      try {
        const data = await api<T>(path, 'POST', body);
        form.reset();
        await done(data);
      } catch (err) {
        setError((err as Error).message);
      }
    });
  }

  const start = (e: FormEvent<HTMLFormElement>) =>
    send<{ secret: string }>(e, 'auth/2fa/setup', (data) => setSecret(data.secret));

  const turnOn = (e: FormEvent<HTMLFormElement>) =>
    send<{ codes: string[] }>(e, 'auth/2fa/enable', (data) => {
      // Shown first: the server gives the backup codes only once
      setCodes(data.codes);
      setSecret('');
      return onChange();
    });

  function turnOff(e: FormEvent<HTMLFormElement>) {
    if (!confirm('Turn off two-factor login? Your backup codes stop working.')) return e.preventDefault();
    send(e, 'auth/2fa/disable', () => {
      setCodes([]);
      return onChange();
    });
  }

  return (
    <section id="two-factor" tabIndex={-1}>
      <h2>Two-factor login</h2>
      {codes.length > 0 && (
        <p role="status">
          Save these backup codes now; each works once: <code>{codes.join(' ')}</code>
        </p>
      )}
      {on ? (
        <>
          <p>Two-factor login is on. To get new backup codes, turn it off and on again.</p>
          <form onSubmit={turnOff}>
            <input
              name="password"
              type="password"
              aria-label="Password"
              placeholder="Your password"
              autoComplete="current-password"
              required
            />
            <input
              name="code"
              aria-label="6-digit code or backup code"
              placeholder="6-digit code or backup code"
              autoComplete="one-time-code"
              required
            />
            <button disabled={busy}>Turn off</button>
          </form>
        </>
      ) : (
        <>
          <p>Two-factor login is off. You need an authenticator app to turn it on.</p>
          <form onSubmit={start}>
            <input
              name="password"
              type="password"
              aria-label="Password"
              placeholder="Your password"
              autoComplete="current-password"
              required
            />
            <button disabled={busy}>Get a key</button>
          </form>
          {secret && (
            <form onSubmit={turnOn}>
              <p>
                Add this key to your authenticator app (time-based): <code>{secret}</code>
              </p>
              <input
                name="code"
                aria-label="6-digit code"
                placeholder="6-digit code"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
              />
              <button disabled={busy}>Turn on</button>
            </form>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
