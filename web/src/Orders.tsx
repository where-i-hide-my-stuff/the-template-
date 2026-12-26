import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { brand } from './brand';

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
  const loadItems = () =>
    api<{ items: Item[] }>('items?limit=100')
      .then((data) => setItems(data.items))
      .catch(fail);

  function send(path: string, method: string, body: object) {
    setError('');
    api(path, method, body).then(load).catch(fail);
  }

  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    send('orders', 'POST', { lines: [{ itemId: Number(data.get('item')), quantity: Number(data.get('quantity')) }] });
  }

  return (
    <section>
      <h2>Orders</h2>
      <form onSubmit={create}>
        <select name="item" aria-label="Item" required onFocus={loadItems}>
          <option value="">Choose an item</option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        <input name="quantity" type="number" aria-label="Quantity" min={1} max={1000} defaultValue={1} required />
        <button>Place order</button>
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
