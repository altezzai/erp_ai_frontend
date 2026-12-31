import { useEffect, useState } from 'react';

/**
 * Lightweight client-side clock tick (zero network/server load).
 * Only runs an interval while `active` is true.
 */
export function useLiveClock(active: boolean, intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [active, intervalMs]);

  return now;
}

export function getElapsedMs(checkInAt?: string | null, now: number = Date.now()): number {
  if (!checkInAt) return 0;
  const start = new Date(checkInAt).getTime();
  if (Number.isNaN(start)) return 0;
  return Math.max(0, now - start);
}

export function formatElapsedHms(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}s`;
}
