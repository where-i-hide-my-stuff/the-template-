import { useEffect, useState } from 'react';
import { api, User } from './api';

type Row = User & { id: number; disabled: boolean };

export function Users({ myEmail }: { myEmail: string }) {
  const [users, setUsers] = useState<Row[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');

  const load = () =>
    api<{ items: Row[]; hasMore: boolean }>(`users?page=${page}`).then((data) => {
      setUsers(data.items);
      setHasMore(data.hasMore);
    });
  const show = (e: Error) => setError(e.message);

  useEffect(() => {
    load().catch(show);
    // Runs on first show and on page change only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  function change(id: number, changes: Partial<Pick<Row, 'role' | 'disabled'>>) {
    setError('');
    api(`users/${id}`, 'PATCH', changes).then(load).catch(show);
  }

  return (
    <section>
      <h2>Users</h2>
      <ul>
        {users.map((user) => (
          <li key={user.id}>
            {user.email}{' '}
            {user.email === myEmail ? (
              <em>(you)</em>
            ) : (
              <>
                <select
                  aria-label={`Role of ${user.email}`}
                  value={user.role}
                  onChange={(e) => change(user.id, { role: e.target.value as Row['role'] })}
                >
                  <option>ADMIN</option>
                  <option>STAFF</option>
                  <option>CUSTOMER</option>
                </select>{' '}
                <button onClick={() => change(user.id, { disabled: !user.disabled })}>
                  {user.disabled ? 'Enable' : 'Disable'}
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      {page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}
      {hasMore && <button onClick={() => setPage(page + 1)}>Next</button>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
