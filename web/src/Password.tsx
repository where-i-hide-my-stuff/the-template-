import { FormEvent, useState } from 'react';
import { api } from './api';
import { t } from './i18n';

export function Password() {
  const [message, setMessage] = useState('');

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setMessage('');
    api('auth/password', 'POST', Object.fromEntries(new FormData(form)))
      .then(() => {
        form.reset();
        setMessage(t('Password changed'));
      })
      .catch((error: Error) => setMessage(error.message));
  }

  return (
    <section>
      <h2>{t('Change password')}</h2>
      <form onSubmit={submit}>
        <input
          name="currentPassword"
          type="password"
          aria-label={t('Current password')}
          placeholder={t('Current password')}
          autoComplete="current-password"
          required
        />
        <input
          name="newPassword"
          type="password"
          aria-label={t('New password (8+ characters)')}
          placeholder={t('New password (8+ characters)')}
          autoComplete="new-password"
          minLength={8}
          required
        />
        <button>{t('Change password')}</button>
      </form>
      {message && <p role="status">{message}</p>}
    </section>
  );
}
