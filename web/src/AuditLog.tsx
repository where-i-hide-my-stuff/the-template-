import { useState } from 'react';
import { usePages } from './usePages';

type Entry = {
  id: number;
  action: string;
  actorId: number;
  actorEmail: string | null;
  targetId: number;
  createdAt: string;
};

// Who did what, newest first. Loaded only when an admin opens it
export function AuditLog() {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <h2>Audit log</h2>
      <button aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide audit log' : 'Show audit log'}
      </button>
      {open && <Entries />}
    </section>
  );
}

function Entries() {
  const [error, setError] = useState('');
  const { items, hasMore, page, setPage } = usePages<Entry>('users/audit', setError);
  return (
    <>
      <ul>
        {items.map((entry) => (
          <li key={entry.id}>
            {new Date(entry.createdAt).toLocaleString()}: {entry.actorEmail ?? `user #${entry.actorId}`}, {entry.action}
            , record #{entry.targetId}
          </li>
        ))}
      </ul>
      {page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}
      {hasMore && <button onClick={() => setPage(page + 1)}>Next</button>}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
