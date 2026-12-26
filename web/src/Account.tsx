import { FormEvent, useState } from 'react';
import { api } from './api';
import { TwoFactor } from './TwoFactor';

type Props = { twoFactor: boolean; onTwoFactorChange: () => Promise<unknown> };

export function Account({ twoFactor, onTwoFactorChange }: Props) {
  const [message, setMessage] = useState('');

  async function send(e: FormEvent<HTMLFormElement>, path: string, done: () => void) {
    e.preventDefault();
    const form = e.currentTarget;
    setMessage('');
    try {
      await api(path, 'POST', Object.fromEntries(new FormData(form)));
      done();
      form.reset();
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  return (
    <>
      <TwoFactor on={twoFactor} onChange={onTwoFactorChange} />
      <section>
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
    </>
  );
}
