import { useState } from 'react';
import { api } from './api';
import { usePages } from './usePages';

type Message = { id: number; name: string; email: string; message: string; createdAt: string };

// What people sent with the contact form, newest first. For staff
export function Messages() {
  const [error, setError] = useState('');
  const { items, hasMore, page, setPage, reload } = usePages<Message>('contact', setError);

  async function remove({ id, name }: Message) {
    if (!confirm(`Delete the message from ${name}?`)) return;
    setError('');
    try {
      await api(`contact/${id}`, 'DELETE');
      reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <section>
      <h2>Messages</h2>
      {!items.length && !error && <p>No messages.</p>}
      <ul>
        {items.map((message) => (
          <li key={message.id}>
            <strong>{message.name}</strong> <a href={`mailto:${message.email}`}>{message.email}</a>,{' '}
            {new Date(message.createdAt).toLocaleString()}
            <p className="message" dir="auto">
              {message.message}
            </p>
            <button aria-label={`Delete the message from ${message.name}`} onClick={() => remove(message)}>
              Delete
            </button>
          </li>
        ))}
      </ul>
      {page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}{' '}
      {hasMore && <button onClick={() => setPage(page + 1)}>Next</button>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
