import { FormEvent, useState } from 'react';
import { api } from './api';
import { t } from './i18n';

type Type = 'verify' | 'reset' | 'email';
type Props = { type: Type; token: string; onDone: (message: string) => void };

const pages = {
  verify: { path: 'auth/verify', title: 'Confirm your email', button: 'Confirm', done: 'Email confirmed.' },
  reset: { path: 'auth/reset', title: 'Choose a new password', button: 'Save password', done: 'Password changed.' },
  email: { path: 'auth/email/confirm', title: 'Confirm your new email', button: 'Confirm', done: 'Email changed.' },
};

// The page opened from an email
export function EmailLink({ type, token, onDone }: Props) {
  const [error, setError] = useState('');
  const reset = type === 'reset';
  const page = pages[type];

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get('password'));
    setError('');
    api(page.path, 'POST', reset ? { token, newPassword: password } : { token, password })
      .then(() => onDone(`${t(page.done)} ${t('You can sign in.')}`))
      .catch((failure: Error) => setError(failure.message));
  }

  return (
    <main>
      <h1>{t(page.title)}</h1>
      <form onSubmit={submit}>
        <input
          name="password"
          type="password"
          minLength={8}
          required
          aria-label={t('Password')}
          placeholder={t(reset ? 'New password (8+ characters)' : 'Your password')}
          autoComplete={reset ? 'new-password' : 'current-password'}
        />
        <button>{t(page.button)}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <button onClick={() => onDone('')}>{t('Back to sign in')}</button>
    </main>
  );
}
