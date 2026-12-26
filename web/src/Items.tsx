import { FormEvent, useEffect, useState } from 'react';
import { api } from './api';
import { money, t } from './i18n';
import { pictureData } from './picture';
import { useBusy } from './useBusy';

type Item = { id: number; name: string; priceCents: number; version: number; imageVersion: number | null };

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
    const file = fields.get('picture') as File;
    once(async () => {
      const request = async () => {
        // Read the picture first, so a bad file saves nothing
        const data = file.size ? await pictureData(file) : null;
        const saved = editing
          ? await api<Item>(`items/${editing.id}`, 'PATCH', { ...item, version: editing.version })
          : await api<Item>('items', 'POST', item);
        // If only the upload fails, the next try edits this item and does not add it twice
        setEditing({ ...saved, imageVersion: editing?.imageVersion ?? null });
        if (data) await api(`items/${saved.id}/image`, 'PUT', { data });
        form.reset();
        setEditing(null);
      };
      return run(request());
    });
  }

  return (
    <section>
      <h2>{t('Items')}</h2>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            {item.imageVersion && (
              <img src={`/api/items/${item.id}/image?v=${item.imageVersion}`} alt={item.name} loading="lazy" />
            )}
            <bdi>{item.name}</bdi>: {money(item.priceCents)}
            {canEdit && (
              <>
                {' '}
                <button onClick={() => setEditing(item)}>{t('Edit')}</button>
                <button
                  onClick={() => confirm(`${t('Delete?')} ${item.name}`) && run(api(`items/${item.id}`, 'DELETE'))}
                >
                  {t('Delete')}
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
            aria-label={t('Name')}
            placeholder={t('Name')}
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
            aria-label={t('Price')}
            placeholder={t('Price')}
            required
            defaultValue={editing ? editing.priceCents / 100 : ''}
          />
          <label>
            {t('Picture')}
            <input name="picture" type="file" accept="image/jpeg,image/png,image/webp" />
          </label>
          {editing?.imageVersion && (
            <button
              type="button"
              onClick={() => run(api(`items/${editing.id}/image`, 'DELETE').then(() => setEditing(null)))}
            >
              {t('Remove picture')}
            </button>
          )}
          <button disabled={busy}>{t(editing ? 'Save' : 'Add item')}</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
