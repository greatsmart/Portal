'use client';

import { useSyncExternalStore } from 'react';

// Sound and data saving, shared by every video on the page.
type Playback = { sound: boolean; saver: boolean };
const START: Playback = { sound: false, saver: false };
let now = START;
let read = false;
const listeners = new Set<() => void>();

function load() {
  if (read) return now;
  read = true;
  const phone = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ?? false;
  let kept: string | null = null;
  try { kept = localStorage.getItem('portal-data-saver'); } catch { /* private browsing */ }
  now = { sound: false, saver: kept === null ? phone : kept === '1' };
  return now;
}
function change(next: Partial<Playback>) {
  now = { ...now, ...next };
  if (next.saver !== undefined) try { localStorage.setItem('portal-data-saver', next.saver ? '1' : '0'); } catch { /* private browsing */ }
  listeners.forEach((listener) => listener());
}
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** With the data saver on, videos download only when the person taps play. */
export function usePlayback() {
  const state = useSyncExternalStore(subscribe, load, () => START);
  return { ...state, setSound: (sound: boolean) => change({ sound }), setSaver: (saver: boolean) => change({ saver }) };
}
