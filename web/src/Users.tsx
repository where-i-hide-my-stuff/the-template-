import { useState } from 'react';
import { api, User } from './api';
import { usePages } from './usePages';

type Row = Pick<User, 'email' | 'role'> & { id: number; disabled: boolean };

export function Users({ myEmail }: { myEmail: string }) {
  const [error, setError] = useState('');
  const { items: users, hasMore, page, setPage, reload } = usePages<Row>('users', setError);

  function change(user: Row, changes: Partial<Pick<Row, 'role' | 'disabled'>>, question: string) {
    if (!confirm(question)) return;
    setError('');
    api(`users/${user.id}`, 'PATCH', changes)
      .then(reload)
      .catch((e: Error) => setError(e.message));
  }

  function changeRole(user: Row, role: Row['role']) {
    change(user, { role }, `Change ${user.email} from ${user.role} to ${role}?`);
  }

  function toggle(user: Row) {
    const question = user.disabled ? `Let ${user.email} sign in again?` : `Disable ${user.email} and sign them out?`;
    change(user, { disabled: !user.disabled }, question);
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
                  onChange={(e) => changeRole(user, e.target.value as Row['role'])}
                >
                  <option>ADMIN</option>
                  <option>STAFF</option>
                  <option>CUSTOMER</option>
                </select>{' '}
                <button onClick={() => toggle(user)}>{user.disabled ? 'Enable' : 'Disable'}</button>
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
