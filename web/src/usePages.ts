import { useCallback, useEffect, useState } from 'react';
import { api } from './api';

type Page<T> = { items: T[]; hasMore: boolean };

// A list that is read page by page. onError must stay the same between renders, like a state setter
export function usePages<T extends { id: number }>(path: string, onError: (message: string) => void) {
  const [data, setData] = useState<Page<T> & { page: number }>({ items: [], hasMore: false, page: 1 });
  // The last id of each earlier page: the next page starts after it
  const [ends, setEnds] = useState<number[]>([]);
  const [round, setRound] = useState(0);
  const page = ends.length + 1;

  useEffect(() => {
    // A slow answer for another page must not replace the page shown now
    let current = true;
    api<Page<T>>(`${path}?${page > 1 ? `after=${ends[page - 2]}` : 'page=1'}`)
      .then((next) => {
        if (!current) return;
        // The last row of a page was deleted: go back one page
        if (!next.items.length && page > 1) setEnds(ends.slice(0, -1));
        else setData({ ...next, page });
      })
      .catch((e: Error) => current && onError(e.message));
    return () => {
      current = false;
    };
  }, [path, page, ends, round, onError]);

  const reload = useCallback(() => setRound((n) => n + 1), []);
  // Not before this page has arrived: only then is its last row known
  const next = () =>
    data.page === page && data.items.length && setEnds([...ends, data.items[data.items.length - 1].id]);
  const previous = () => setEnds(ends.slice(0, -1));
  return { items: data.items, hasMore: data.hasMore, page, next, previous, reload };
}
