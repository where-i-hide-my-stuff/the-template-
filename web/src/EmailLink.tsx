import { FormEvent, useState } from 'react';
import { api } from './api';

type Props = { type: 'verify' | 'reset'; token: string; onDone: (message: string) => void };

// The page opened from an email: confirm the address, or choose a new password
export function EmailLink({ type, token, onDone }: Props) {
  const [error, setError] = useState('');
  const verify = type === 'verify';

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get('password'));
    setError('');
    api(`auth/${type}`, 'POST', verify ? { token, password } : { token, newPassword: password })
      .then(() => onDone(verify ? 'Email confirmed. You can sign in.' : 'Password changed. You can sign in.'))
      .catch((failure: Error) => setError(failure.message));
  }

  return (
    <main>
      <h1>{verify ? 'Confirm your email' : 'Choose a new password'}</h1>
      <form onSubmit={submit}>
        <input
          name="password"
          type="password"
          minLength={8}
          required
          placeholder={verify ? 'Your password' : 'New password (8+ characters)'}
          autoComplete={verify ? 'current-password' : 'new-password'}
        />
        <button>{verify ? 'Confirm' : 'Save password'}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <button onClick={() => onDone('')}>Back to sign in</button>
    </main>
  );
}
