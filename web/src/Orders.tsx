import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { money, t } from './i18n';
import { requestId } from './requestId';
import { useBusy } from './useBusy';

type Order = {
  id: number;
  status: string;
  totalCents: number;
  paymentMethod: 'CASH' | 'TRANSFER';
  paymentReference: string | null;
  customerName: string | null;
  phone: string | null;
  address: string | null;
  note: string | null;
  lines: { name: string; quantity: number }[];
};
type Item = { id: number; name: string };

export function Orders({ isStaff }: { isStaff: boolean }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  // Empty: the business takes cash only
  const [transfer, setTransfer] = useState('');
  const [method, setMethod] = useState('CASH');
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

  useEffect(() => {
    api<{ transferInstructions: string }>('orders/payment-info')
      .then((data) => setTransfer(data.transferInstructions))
      .catch(fail);
  }, []);

  // The item list is read when the box is opened, so new items appear
  const loadItems = () =>
    api<{ items: Item[] }>('items?limit=100')
      .then((data) => setItems(data.items))
      .catch(fail);

  function send(path: string, method: string, body: object, done?: () => void) {
    once(() => {
      setError('');
      setNotice('');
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
    const details = Object.fromEntries(
      ['customerName', 'phone', 'address', 'note', 'paymentReference'].map((key) => [key, String(data.get(key) ?? '')]),
    );
    send('orders', 'POST', { ...details, paymentMethod: method, lines, requestId: nextId.current }, () => {
      nextId.current = requestId();
      setNotice(t('Order received'));
    });
  }

  return (
    <section>
      <h2>{t('Orders')}</h2>
      {/* A different choice is a different order */}
      <form onSubmit={create} onChange={() => (nextId.current = requestId())}>
        <select name="item" aria-label={t('Item')} required onFocus={loadItems}>
          <option value="">{t('Choose an item')}</option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        <input name="quantity" type="number" aria-label={t('Quantity')} min={1} max={1000} defaultValue={1} required />
        <input name="customerName" aria-label={t('Your name')} placeholder={t('Your name')} maxLength={100} required />
        <input
          name="phone"
          type="tel"
          aria-label={t('Phone number')}
          placeholder={t('Phone number')}
          maxLength={20}
          required
        />
        <input
          name="address"
          aria-label={t('Delivery address')}
          placeholder={t('Delivery address')}
          maxLength={300}
          required
        />
        <input name="note" aria-label={t('Note (optional)')} placeholder={t('Note (optional)')} maxLength={500} />
        {transfer && (
          <select aria-label={t('Payment')} value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="CASH">{t('Cash on delivery')}</option>
            <option value="TRANSFER">{t('Money transfer')}</option>
          </select>
        )}
        {method === 'TRANSFER' && (
          <>
            <p dir="auto">{transfer}</p>
            <input
              name="paymentReference"
              aria-label={t('Transfer number (if already sent)')}
              placeholder={t('Transfer number (if already sent)')}
              maxLength={100}
            />
          </>
        )}
        <button disabled={busy}>{t('Place order')}</button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {orders.length === 0 && <p>{t('No orders yet.')}</p>}
      <ul>
        {orders.map((order) => (
          <li key={order.id}>
            <bdi>#{order.id}</bdi> {order.lines.map((line) => `${line.quantity} × ${line.name}`).join(', ')}:{' '}
            {money(order.totalCents)} ({t(order.status)}){' '}
            <div dir="auto">
              {[
                t(order.paymentMethod === 'TRANSFER' ? 'Money transfer' : 'Cash on delivery'),
                order.paymentReference,
                order.customerName,
                order.phone,
                order.address,
                order.note,
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
            {isStaff && order.status === 'NEW' && (
              <button onClick={() => send(`orders/${order.id}`, 'PATCH', { status: 'PAID' })}>{t('Mark paid')}</button>
            )}{' '}
            {!isStaff && order.status === 'NEW' && (
              <button
                disabled={busy}
                onClick={() => confirm(t('Cancel this order?')) && send(`orders/${order.id}/cancel`, 'POST', {})}
              >
                {t('Cancel order')}
              </button>
            )}
            {isStaff && order.status !== 'CANCELLED' && (
              <button onClick={() => send(`orders/${order.id}`, 'PATCH', { status: 'CANCELLED' })}>
                {t('Cancel')}
              </button>
            )}
          </li>
        ))}
      </ul>
      {page > 1 && <button onClick={() => setPage(page - 1)}>{t('Previous')}</button>}{' '}
      {hasMore && <button onClick={() => setPage(page + 1)}>{t('Next')}</button>}
    </section>
  );
}
