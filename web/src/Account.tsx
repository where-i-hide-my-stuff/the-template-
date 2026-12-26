import { FormEvent, useState } from 'react';
import { api } from './api';

export function Account({ isAdmin }: { isAdmin: boolean }) {
  const [secret, setSecret] = useState('');
  const [message, setMessage] = useState('');
  const [codes, setCodes] = useState<string[]>([]);

  async function send(
    e: FormEvent<HTMLFormElement>,
    path: string,
    done: (data: { secret: string; codes: string[] }) => void,
  ) {
    e.preventDefault();
    const form = e.currentTarget;
    setMessage('');
    try {
      done(await api<{ secret: string; codes: string[] }>(path, 'POST', Object.fromEntries(new FormData(form))));
      form.reset();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  return (
    <section>
      {isAdmin && (
        <>
          <h2>Two-factor login</h2>
          <form onSubmit={(e) => send(e, 'auth/2fa/setup', (data) => setSecret(data.secret))}>
            <input name="password" type="password" aria-label="Password" placeholder="Your password" required />
            <button>Get a key</button>
          </form>
          {secret && (
            <form onSubmit={(e) => send(e, 'auth/2fa/enable', (data) => setCodes(data.codes))}>
              <p>
                Add this key to your authenticator app (time-based): <code>{secret}</code>
              </p>
              <input name="code" aria-label="6-digit code" placeholder="6-digit code" inputMode="numeric" required />
              <button>Turn on</button>
            </form>
          )}
        </>
      )}
      {codes.length > 0 && (
        <p role="status">
          Two-factor login is on. Save these backup codes now; each works once: <code>{codes.join(' ')}</code>
        </p>
      )}
      <h2>Change email</h2>
      <form onSubmit={(e) => send(e, 'auth/email', () => setMessage('Check the new address to finish the change.'))}>
        <input name="newEmail" type="email" aria-label="New email" placeholder="New email" required />
        <input name="password" type="password" aria-label="Password" placeholder="Your password" required />
        <button>Change email</button>
      </form>
      <h2>Your data</h2>
      <a href="/api/v1/auth/export" download="my-data.json">
        Download my data
      </a>
      <form
        onSubmit={(e) =>
          confirm('Delete your account permanently?')
            ? send(e, 'auth/delete', () => location.reload())
            : e.preventDefault()
        }
      >
        <input name="password" type="password" aria-label="Password" placeholder="Your password" required />
        <button>Delete my account</button>
      </form>
      {message && <p role="alert">{message}</p>}
    </section>
  );
}
