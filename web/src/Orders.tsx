import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { brand } from './brand';
import { requestId } from './requestId';
import { useBusy } from './useBusy';

type Order = { id: number; status: string; totalCents: number; lines: { name: string; quantity: number }[] };
type Item = { id: number; name: string };

const money = (cents: number) =>
  new Intl.NumberFormat(undefined, { style: 'currency', currency: brand.currency }).format(cents / 100);

export function Orders({ isStaff }: { isStaff: boolean }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const fail = (e: Error) => setError(e.message);
  const [busy, once] = useBusy();
  // Kept until the order is saved, so trying again after a lost reply cannot order twice
  const nextId = useRef(requestId());

  const load = useCallback(() => {
    api<{ items: Order[]; hasMore: boolean }>(`orders?page=${page}`)
      .then((data) => {
        setOrders(data.items);
        setHasMore(data.hasMore);
      })
      .catch(fail);
  }, [page]);

  useEffect(load, [load]);

  // The item list is read when the box is opened, so new items appear
  const loadItems = async () => {
    try {
      const all: Item[] = [];
      for (let next = 1, more = true; more; next++) {
        const data = await api<{ items: Item[]; hasMore: boolean }>(`items?page=${next}&limit=100`);
        all.push(...data.items);
        more = data.hasMore;
      }
      setItems(all);
    } catch (e) {
      fail(e as Error);
    }
  };

  function send(path: string, method: string, body: object, done?: () => void) {
    once(() => {
      setError('');
      return api(path, method, body)
        .then(() => {
          done?.();
          load();
        })
        .catch(fail);
    });
  }

  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const lines = [{ itemId: Number(data.get('item')), quantity: Number(data.get('quantity')) }];
    send('orders', 'POST', { lines, requestId: nextId.current }, () => (nextId.current = requestId()));
  }

  return (
    <section>
      <h2>Orders</h2>
      {/* A different choice is a different order */}
      <form onSubmit={create} onChange={() => (nextId.current = requestId())}>
        <select name="item" aria-label="Item" required onFocus={loadItems}>
          <option value="">Choose an item</option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        <input name="quantity" type="number" aria-label="Quantity" min={1} max={1000} defaultValue={1} required />
        <button disabled={busy}>Place order</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {orders.length === 0 && <p>No orders yet.</p>}
      <ul>
        {orders.map((order) => (
          <li key={order.id}>
            #{order.id} {order.lines.map((line) => `${line.quantity} × ${line.name}`).join(', ')}:{' '}
            {money(order.totalCents)} ({order.status}){' '}
            {isStaff && order.status === 'NEW' && (
              <button onClick={() => send(`orders/${order.id}`, 'PATCH', { status: 'PAID' })}>Mark paid</button>
            )}{' '}
            {!isStaff && order.status === 'NEW' && (
              <button
                disabled={busy}
                onClick={() => confirm('Cancel this order?') && send(`orders/${order.id}/cancel`, 'POST', {})}
              >
                Cancel order
              </button>
            )}
            {isStaff && order.status !== 'CANCELLED' && (
              <button onClick={() => send(`orders/${order.id}`, 'PATCH', { status: 'CANCELLED' })}>Cancel</button>
            )}
          </li>
        ))}
      </ul>
      {page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}{' '}
      {hasMore && <button onClick={() => setPage(page + 1)}>Next</button>}
    </section>
  );
}
