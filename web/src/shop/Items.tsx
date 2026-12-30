import { FormEvent, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { currency } from '../brand';
import { money } from './money';
import { pictureData } from './picture';
import { useBusy } from '../useBusy';
import { usePages } from '../usePages';

type Item = { id: number; name: string; priceCents: number; version: number; imageVersion: number | null };

export function Items({ canEdit }: { canEdit: boolean }) {
  const [editing, setEditing] = useState<Item | null>(null);
  const [error, setError] = useState('');
  const [busy, once] = useBusy();
  const { items, hasMore, page, next, previous, reload } = usePages<Item>('items', setError);
  const nameField = useRef<HTMLInputElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);

  // The form is below the list, often off the screen: go there
  useEffect(() => {
    if (editing) nameField.current?.focus();
  }, [editing]);

  function edit(item: Item, button: HTMLButtonElement) {
    editButton.current = button;
    // A copy, so pressing Edit twice goes to the form again
    setEditing({ ...item });
  }

  function stopEditing() {
    setEditing(null);
    // Back to where the person was in the list
    editButton.current?.focus();
  }

  async function run(work: () => Promise<unknown>) {
    setError('');
    try {
      await work();
      reload();
    } catch (e) {
      const { message } = e as Error;
      setError(message);
      if (e instanceof ApiError && e.code === 'ITEM_CHANGED') {
        setEditing(null);
        reload();
      }
    }
  }

  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    const item = { name: String(fields.get('name')), priceCents: Math.round(Number(fields.get('price')) * 100) };
    const file = (form.elements.namedItem('picture') as HTMLInputElement).files?.[0];
    once(() =>
      run(async () => {
        // Read the picture first, so a bad file saves nothing
        const data = file ? await pictureData(file) : null;
        const saved = editing
          ? await api<Item>(`items/${editing.id}`, 'PATCH', { ...item, version: editing.version })
          : await api<Item>('items', 'POST', item);
        if (data) {
          try {
            await api(`items/${saved.id}/image`, 'PUT', { data });
          } catch (e) {
            // The next try edits this item, so it is not added twice
            setEditing(saved);
            reload();
            throw new Error(`The item was saved, but not its picture: ${(e as Error).message}`, { cause: e });
          }
        }
        if (editing) stopEditing();
        else form.reset();
      }),
    );
  }

  function removePicture(item: Item) {
    if (!confirm(`Remove the picture of ${item.name}?`)) return;
    once(() =>
      run(async () => {
        await api(`items/${item.id}/image`, 'DELETE');
        stopEditing();
      }),
    );
  }

  function remove(item: Item) {
    if (!confirm(`Delete ${item.name}?`)) return;
    run(async () => {
      await api(`items/${item.id}?version=${item.version}`, 'DELETE');
      if (editing?.id === item.id) setEditing(null);
    });
  }

  return (
    <section>
      <h2>Items</h2>
      <ul className="cards">
        {items.map((item) => (
          <li key={item.id}>
            {item.imageVersion && (
              <img src={`/api/v1/items/${item.id}/image?v=${item.imageVersion}`} alt={item.name} loading="lazy" />
            )}
            {item.name}: {money(item.priceCents)}
            {canEdit && (
              <>
                {' '}
                <button aria-label={`Edit ${item.name}`} onClick={(e) => edit(item, e.currentTarget)}>
                  Edit
                </button>
                <button aria-label={`Delete ${item.name}`} onClick={() => remove(item)}>
                  Delete
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      {page > 1 && <button onClick={previous}>Previous</button>} {hasMore && <button onClick={next}>Next</button>}
      {/* Closed until needed. Editing an item opens it */}
      {canEdit && (
        <details open={editing ? true : undefined}>
          <summary>{editing ? `Edit ${editing.name}` : 'Add an item'}</summary>
          <form key={editing?.id ?? 'new'} onSubmit={save}>
            <input
              ref={nameField}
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
              max="10000000000"
              aria-label={`Price (${currency})`}
              placeholder={`Price (${currency})`}
              required
              defaultValue={editing ? editing.priceCents / 100 : ''}
            />
            <label>
              Picture (JPEG, PNG or WebP) <input name="picture" type="file" accept="image/jpeg,image/png,image/webp" />
            </label>
            {editing?.imageVersion && (
              <button type="button" disabled={busy} onClick={() => removePicture(editing)}>
                Remove picture
              </button>
            )}
            <button disabled={busy}>{editing ? 'Save' : 'Add item'}</button>
            {editing && (
              <button type="button" onClick={stopEditing}>
                Cancel
              </button>
            )}
          </form>
        </details>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
