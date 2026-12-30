import { vi } from 'vitest';

export const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status });

// Answers from a list of 'METHOD path' replies and remembers what was sent
export function serve(replies: Record<string, object>) {
  const sent: { route: string; body?: Record<string, unknown> }[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const route = `${init?.method ?? 'GET'} ${url.replace('/api/v1/', '')}`;
    sent.push({ route, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    return json(replies[route] ?? { items: [], hasMore: false });
  });
  return sent;
}
export const changes = (sent: { route: string }[]) => sent.filter(({ route }) => !route.startsWith('GET'));
