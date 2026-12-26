import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { t } from './i18n';

type Message = { id: number; name: string; email: string; message: string };

export function Messages() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const fail = (e: Error) => setError(e.message);

  const load = useCallback(() => {
    api<{ items: Message[]; hasMore: boolean }>(`contact?page=${page}`)
      .then((data) => {
        setMessages(data.items);
        setHasMore(data.hasMore);
      })
      .catch(fail);
  }, [page]);

  useEffect(load, [load]);

  return (
    <section>
      <h2>{t('Messages')}</h2>
      {messages.length === 0 && <p>{t('No messages yet.')}</p>}
      <ul>
        {messages.map((message) => (
          <li key={message.id}>
            <strong>{message.name}</strong> <a href={`mailto:${message.email}`}>{message.email}</a>
            <p dir="auto">{message.message}</p>
            <button
              onClick={() =>
                confirm(t('Delete this message?')) && api(`contact/${message.id}`, 'DELETE').then(load).catch(fail)
              }
            >
              {t('Delete')}
            </button>
          </li>
        ))}
      </ul>
      {page > 1 && <button onClick={() => setPage(page - 1)}>{t('Previous')}</button>}{' '}
      {hasMore && <button onClick={() => setPage(page + 1)}>{t('Next')}</button>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
