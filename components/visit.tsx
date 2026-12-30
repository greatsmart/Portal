'use client';

import { useEffect } from 'react';
import { checkIn, noteVisit } from '@/app/actions';

/** Counts a visit for the seller's weekly report, once for each page and browser tab. */
export function Visit({ seller, listing = null }: { seller: string; listing?: string | null }) {
  useEffect(() => { once(`visit:${listing ?? seller}`, () => noteVisit(seller, listing)); }, [seller, listing]);
  return null;
}
/** Notes that a member used Portal today, so the team can see how many come back. */
export function CheckIn() {
  useEffect(() => { once('here', checkIn); }, []);
  return null;
}
function once(key: string, send: () => Promise<void>) {
  const today = new Date().toISOString().slice(0, 10);
  try {
    if (sessionStorage.getItem(key) === today) return;
    sessionStorage.setItem(key, today);
  } catch { /* Private windows may refuse storage. The database counts each visitor once anyway. */ }
  send().catch(() => {});
}
