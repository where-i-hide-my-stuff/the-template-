import { useRef, useState } from 'react';

// Stops a double click from sending the same thing twice
export function useBusy() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);

  async function once(work: () => Promise<unknown>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      await work();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return [busy, once] as const;
}
