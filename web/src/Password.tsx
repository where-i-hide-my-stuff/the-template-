import { FormEvent, useState } from 'react';
import { api } from './api';

export function Password() {
  const [message, setMessage] = useState('');

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setMessage('');
    api('auth/password', 'POST', Object.fromEntries(new FormData(form)))
      .then(() => {
        form.reset();
        setMessage('Password changed');
      })
      .catch((error: Error) => setMessage(error.message));
  }

  return (
    <section>
      <h2>Change password</h2>
      <form onSubmit={submit}>
        <input
          name="currentPassword"
          type="password"
          aria-label="Current password"
          placeholder="Current password"
          autoComplete="current-password"
          required
        />
        <input
          name="newPassword"
          type="password"
          aria-label="New password (8+ characters)"
          placeholder="New password (8+ characters)"
          autoComplete="new-password"
          minLength={8}
          required
        />
        <button>Change password</button>
      </form>
      {message && <p role="status">{message}</p>}
    </section>
  );
}
