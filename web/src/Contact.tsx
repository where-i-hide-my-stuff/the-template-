import { FormEvent, useState } from 'react';
import { api } from './api';
import { useBusy } from './useBusy';

export function Contact() {
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, once] = useBusy();

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    once(async () => {
      setNotice('');
      setError('');
      try {
        await api('contact', 'POST', body);
        form.reset();
        setNotice('Thank you. We got your message.');
      } catch (err) {
        setError((err as Error).message);
      }
    });
  }

  return (
    <section>
      <h2>Contact us</h2>
      <form onSubmit={submit}>
        <input name="name" aria-label="Your name" placeholder="Your name" maxLength={100} required />
        <input name="email" type="email" aria-label="Your email" placeholder="Your email" required />
        <textarea
          name="message"
          aria-label="Message"
          placeholder="Message"
          rows={4}
          minLength={5}
          maxLength={2000}
          required
        />
        {/* Hidden from people; robots fill it in and are ignored */}
        <input name="website" className="trap" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <button disabled={busy}>Send message</button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
