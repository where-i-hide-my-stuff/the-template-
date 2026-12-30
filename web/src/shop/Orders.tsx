import { FormEvent, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { money } from './money';
import { requestId } from './requestId';
import { useBusy } from '../useBusy';
import { usePages } from '../usePages';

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
// One product in the order form
type Row = { key: number; itemId: string; quantity: string };
const emptyRow = (key: number): Row => ({ key, itemId: '', quantity: '1' });
const maxRows = 50; // the same limit as the API

const details = ['customerName', 'phone', 'address', 'note', 'paymentReference'] as const;
type Item = { id: number; name: string; priceCents: number };

export function Orders({ isStaff }: { isStaff: boolean }) {
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState('');
  const [placed, setPlaced] = useState('');
  const [rows, setRows] = useState([emptyRow(0)]);
  const nextKey = useRef(1);
  const addButton = useRef<HTMLButtonElement>(null);
  // Where to send a transfer; empty when only cash is accepted
  const [transfer, setTransfer] = useState('');
  const { items: orders, hasMore, page, next, previous, reload } = usePages<Order>('orders', setError);
  const fail = (e: Error) => setError(e.message);
  const [busy, once] = useBusy();
  // Kept until the order is saved, so trying again after a lost reply cannot order twice
  const nextId = useRef(requestId());

  useEffect(() => {
    api<{ transferInstructions: string }>('orders/payment-info')
      .then((info) => setTransfer(info.transferInstructions))
      .catch(() => {}); // Cash still works
  }, []);

  // Only to show it before ordering. The server counts the real total from its own prices
  const total = rows.reduce((sum, row) => {
    const item = items.find(({ id }) => id === Number(row.itemId));
    return sum + (item ? item.priceCents * Math.max(0, Number(row.quantity)) : 0);
  }, 0);

  // A different choice is a different order
  function changeRows(next: Row[]) {
    nextId.current = requestId();
    setRows(next);
  }
  const change = (key: number, value: Partial<Row>) =>
    changeRows(rows.map((row) => (row.key === key ? { ...row, ...value } : row)));

  function removeRow(key: number) {
    changeRows(rows.filter((row) => row.key !== key));
    // The pressed button is gone, so the keyboard needs a new place
    addButton.current?.focus();
  }

  // The item list is read when the box is opened, so new items appear
  const loadItems = async () => {
    try {
      const all: Item[] = [];
      for (let more = true; more;) {
        const start = all.length ? `after=${all[all.length - 1].id}` : 'page=1';
        const data = await api<{ items: Item[]; hasMore: boolean }>(`items?${start}&limit=100`);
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
    // The same product in two rows is one line
    const quantities = new Map<number, number>();
    for (const row of rows) {
      const itemId = Number(row.itemId);
      quantities.set(itemId, (quantities.get(itemId) ?? 0) + Number(row.quantity));
    }
    const lines = [...quantities].map(([itemId, quantity]) => ({ itemId, quantity }));
    const delivery = Object.fromEntries(details.map((key) => [key, String(data.get(key) ?? '')]));
    const body = { ...delivery, paymentMethod: data.get('paymentMethod') ?? 'CASH', lines, requestId: nextId.current };
    send('orders', 'POST', body, (order) => {
      nextId.current = requestId();
      form.reset();
      setRows([emptyRow(nextKey.current++)]);
      setPlaced(`Order #${order.id} placed.`);
    });
  }

  function setStatus(order: Order, status: 'PAID' | 'DELIVERED' | 'CANCELLED') {
    const paid = order.status === 'PAID' ? ' It is already paid.' : '';
    const question =
      status === 'CANCELLED'
        ? `Cancel order #${order.id}?${paid}`
        : `Mark order #${order.id} as ${status.toLowerCase()}?`;
    if (confirm(question)) send(`orders/${order.id}`, 'PATCH', { status });
  }

  return (
    <section>
      <h2>Orders</h2>
      {/* Staff mostly handle orders, so for them the form starts closed */}
      <details open={!isStaff}>
        <summary>New order</summary>
        <form onSubmit={create} onChange={() => (nextId.current = requestId())}>
          {rows.map((row, index) => {
            const number = index ? ` ${index + 1}` : '';
            return (
              <div className="order-row" key={row.key}>
                <select
                  aria-label={`Item${number}`}
                  required
                  value={row.itemId}
                  onFocus={loadItems}
                  onChange={(e) => change(row.key, { itemId: e.target.value })}
                >
                  <option value="">Choose an item</option>
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {`${item.name} (${money(item.priceCents)})`}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  aria-label={`Quantity${number}`}
                  min={1}
                  max={1000}
                  required
                  value={row.quantity}
                  onChange={(e) => change(row.key, { quantity: e.target.value })}
                />
                {rows.length > 1 && (
                  <button
                    type="button"
                    className="quiet"
                    aria-label={`Remove item ${index + 1}`}
                    onClick={() => removeRow(row.key)}
                  >
                    Remove
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            className="quiet"
            ref={addButton}
            disabled={rows.length >= maxRows}
            onClick={() => changeRows([...rows, emptyRow(nextKey.current++)])}
          >
            Add another item
          </button>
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
          {total > 0 && <p role="status">{`Total: ${money(total)}`}</p>}
          <button disabled={busy}>Place order</button>
        </form>
      </details>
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
            {isStaff && (order.status === 'PAID' || (order.status === 'NEW' && order.paymentMethod !== 'TRANSFER')) && (
              <button disabled={busy} onClick={() => setStatus(order, 'DELIVERED')}>
                Mark delivered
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
            {isStaff && (order.status === 'NEW' || order.status === 'PAID') && (
              <button disabled={busy} onClick={() => setStatus(order, 'CANCELLED')}>
                Cancel order
              </button>
            )}
          </li>
        ))}
      </ul>
      {page > 1 && <button onClick={previous}>Previous</button>} {hasMore && <button onClick={next}>Next</button>}
    </section>
  );
}
