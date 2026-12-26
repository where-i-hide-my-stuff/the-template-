import { FormEvent, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { money } from './money';
import { requestId } from './requestId';
import { useBusy } from './useBusy';
import { usePages } from './usePages';

type Order = {
  id: number;
  status: string;
  totalCents: number;
  lines: { name: string; quantity: number }[];
  // Empty on older orders, and after the customer deleted their account
  customerName?: string;
  phone?: string;
  address?: string;
  note?: string;
  paymentMethod?: string;
  paymentReference?: string;
};
const details = ['customerName', 'phone', 'address', 'note', 'paymentReference'] as const;
type Item = { id: number; name: string };

export function Orders({ isStaff }: { isStaff: boolean }) {
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState('');
  const [placed, setPlaced] = useState('');
  // Where to send a transfer; empty when only cash is accepted
  const [transfer, setTransfer] = useState('');
  const { items: orders, hasMore, page, setPage, reload } = usePages<Order>('orders', setError);
  const fail = (e: Error) => setError(e.message);
  const [busy, once] = useBusy();
  // Kept until the order is saved, so trying again after a lost reply cannot order twice
  const nextId = useRef(requestId());

  useEffect(() => {
    api<{ transferInstructions: string }>('orders/payment-info')
      .then((info) => setTransfer(info.transferInstructions))
      .catch(() => {}); // Cash still works
  }, []);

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

  function send(path: string, method: string, body: object, done?: (order: Order) => void) {
    once(() => {
      setError('');
      setPlaced('');
      return api<Order>(path, method, body)
        .then((order) => {
          done?.(order);
          reload();
        })
        .catch(fail);
    });
  }

  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const lines = [{ itemId: Number(data.get('item')), quantity: Number(data.get('quantity')) }];
    const delivery = Object.fromEntries(details.map((key) => [key, String(data.get(key) ?? '')]));
    const body = { ...delivery, paymentMethod: data.get('paymentMethod') ?? 'CASH', lines, requestId: nextId.current };
    send('orders', 'POST', body, (order) => {
      nextId.current = requestId();
      form.reset();
      setPlaced(`Order #${order.id} placed.`);
    });
  }

  function setStatus(order: Order, status: 'PAID' | 'CANCELLED') {
    const paid = order.status === 'PAID' ? ' It is already paid.' : '';
    const question = status === 'PAID' ? `Mark order #${order.id} as paid?` : `Cancel order #${order.id}?${paid}`;
    if (confirm(question)) send(`orders/${order.id}`, 'PATCH', { status });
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
        <input name="customerName" aria-label="Your name" placeholder="Your name" maxLength={100} required />
        <input name="phone" type="tel" aria-label="Phone number" placeholder="Phone number" maxLength={20} required />
        <input name="address" aria-label="Delivery address" placeholder="Delivery address" maxLength={300} required />
        <input name="note" aria-label="Note (optional)" placeholder="Note (optional)" maxLength={500} />
        {transfer && (
          <>
            <select name="paymentMethod" aria-label="Payment">
              <option value="CASH">Cash on delivery</option>
              <option value="TRANSFER">Money transfer</option>
            </select>
            <p>For a transfer: {transfer}</p>
            <input
              name="paymentReference"
              aria-label="Transfer number (if already sent)"
              placeholder="Transfer number (if already sent)"
              maxLength={100}
            />
          </>
        )}
        <button disabled={busy}>Place order</button>
      </form>
      {placed && <p role="status">{placed}</p>}
      {error && <p role="alert">{error}</p>}
      {orders.length === 0 && <p>No orders yet.</p>}
      <ul>
        {orders.map((order) => (
          <li key={order.id}>
            #{order.id} {order.lines.map((line) => `${line.quantity} × ${line.name}`).join(', ')}:{' '}
            {money(order.totalCents)} ({order.status}){' '}
            {isStaff && order.address && (
              <p>
                {[order.customerName, order.phone, order.address, order.note].filter(Boolean).join(' · ')}
                {order.paymentMethod === 'TRANSFER' && ` · Transfer ${order.paymentReference || '(no number yet)'}`}
              </p>
            )}
            {isStaff && order.status === 'NEW' && (
              <button disabled={busy} onClick={() => setStatus(order, 'PAID')}>
                Mark paid
              </button>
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
              <button disabled={busy} onClick={() => setStatus(order, 'CANCELLED')}>
                Cancel order
              </button>
            )}
          </li>
        ))}
      </ul>
      {page > 1 && <button onClick={() => setPage(page - 1)}>Previous</button>}{' '}
      {hasMore && <button onClick={() => setPage(page + 1)}>Next</button>}
    </section>
  );
}
