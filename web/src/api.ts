import { language, t } from './i18n';

export type User = { email: string; role: 'ADMIN' | 'STAFF' | 'CUSTOMER' };

export const signedOut = 'signed-out';

export async function api<T = unknown>(path: string, method = 'GET', body?: object): Promise<T> {
  let res: Response;
  try {
    res = await fetch('/api/' + path, {
      method,
      headers: { 'Content-Type': 'application/json', 'Accept-Language': language },
      body: body && JSON.stringify(body),
      // Do not leave a button waiting forever on a bad connection
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error(t('Server is not reachable. Check your connection and try again.'));
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // The session ran out: tell the app to show the sign-in screen
    if (res.status === 401 && path !== 'auth/login' && path !== 'auth/me') window.dispatchEvent(new Event(signedOut));
    throw new Error([data.errors ?? data.message ?? 'Server is not reachable'].flat().map(t).join(', '));
  }
  return data as T;
}
