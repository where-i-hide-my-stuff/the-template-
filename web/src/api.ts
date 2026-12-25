export type User = { email: string; role: 'ADMIN' | 'STAFF' | 'CUSTOMER' };

export async function api<T = unknown>(path: string, method = 'GET', body?: object): Promise<T> {
  const res = await fetch('/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error([data.errors ?? data.message ?? 'Server is not reachable'].flat().join(', '));
  return data as T;
}
