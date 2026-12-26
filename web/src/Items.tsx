import { FormEvent, useEffect, useState } from 'react';
import { api } from './api';
import { useBusy } from './useBusy';

type Item = { id: number; name: string; priceCents: number; version: number };

export function Items({ canEdit }: { canEdit: boolean }) {
  const [items, setItems] = useState<Item[]>([]);
  const [editing, setEditing] = useState<Item | null>(null);
  const [error, setError] = useState('');
  const [busy, once] = useBusy();

  const load = () => api<{ items: Item[] }>('items?limit=100').then((page) => setItems(page.items));
  const run = (work: Promise<unknown>) => {
    setError('');
    return work.then(load).catch((e: Error) => {
      setError(e.message);
      if (e.message.startsWith('Item was changed')) {
        setEditing(null);
        load().catch(() => {});
      }
    });
  };

  useEffect(() => {
    run(Promise.resolve());
    // Runs on first show only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    const item = { name: String(fields.get('name')), priceCents: Math.round(Number(fields.get('price')) * 100) };
    once(() => {
      const request = editing
        ? api(`items/${editing.id}`, 'PATCH', { ...item, version: editing.version })
        : api('items', 'POST', item);
      return run(
        request.then(() => {
          form.reset();
          setEditing(null);
        }),
      );
    });
  }

  return (
    <section>
      <h2>Items</h2>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            {item.name}: {(item.priceCents / 100).toFixed(2)}
            {canEdit && (
              <>
                {' '}
                <button onClick={() => setEditing(item)}>Edit</button>
                <button onClick={() => confirm(`Delete ${item.name}?`) && run(api(`items/${item.id}`, 'DELETE'))}>
                  Delete
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <form key={editing?.id ?? 'new'} onSubmit={save}>
          <input
            name="name"
            aria-label="Name"
            placeholder="Name"
            maxLength={100}
            required
            defaultValue={editing?.name}
          />
          <input
            name="price"
            type="number"
            step="0.01"
            onKeyDown={(e) => ['e', 'E', '+', '-'].includes(e.key) && e.preventDefault()}
            min="0"
            aria-label="Price"
            placeholder="Price"
            required
            defaultValue={editing ? editing.priceCents / 100 : ''}
          />
          <button disabled={busy}>{editing ? 'Save' : 'Add item'}</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
