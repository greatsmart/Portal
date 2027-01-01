'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { FormState, Person } from '@/lib/types';

const Viewer = createContext<Person | null>(null);
export const ViewerProvider = ({ person, children }: { person: Person | null; children: ReactNode }) => <Viewer value={person}>{children}</Viewer>;
export const useViewer = () => useContext(Viewer);

// What the person has just tapped, shown everywhere at once and before the server answers.
const taps = new Map<string, boolean>();
let notice: { words: string; undo?: () => void } | null = null;
let clearing: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

/** A short message at the bottom of the page. `undo` adds a button that takes the last step back. */
export function say(words: string, undo?: () => void) {
  notice = { words, undo };
  clearTimeout(clearing);
  clearing = setTimeout(() => { notice = null; changed(); }, undo ? 6000 : 3500);
  changed();
}
const hush = () => { clearTimeout(clearing); notice = null; changed(); };
export function Notices() {
  const now = useSyncExternalStore(subscribe, () => notice, () => null);
  return (
    <div className="toast" role="status" data-on={now ? true : undefined}>
      {now && <span key={now.words} className="morph">{now.words}</span>}
      {now?.undo && <button type="button" onClick={() => { const { undo } = now; hush(); undo?.(); }}>Undo</button>}
    </div>
  );
}

const noLine = (listener: () => void) => { addEventListener('online', listener); addEventListener('offline', listener); return () => { removeEventListener('online', listener); removeEventListener('offline', listener); }; };
/** Says when the connection is gone, and that nothing typed is lost. */
export function Offline() {
  const on = useSyncExternalStore(noLine, () => navigator.onLine, () => true);
  return <div role="status">{!on && <p className="offline">No connection. What you typed is safe, so try again when you’re back online.</p>}</div>;
}

/** Sends people without an account to sign in, then back here. */
export function useNeedsAccount() {
  const viewer = useViewer();
  const router = useRouter();
  const here = usePathname();
  return useCallback(() => {
    if (viewer) return false;
    router.push(`/sign-in?next=${encodeURIComponent(here)}`);
    return true;
  }, [viewer, router, here]);
}

/** An on/off mark such as a like. `shift` corrects a count that the server worked out before the tap. */
export function useMark(key: string, server: boolean, save: (on: boolean) => Promise<FormState>) {
  const tapped = useSyncExternalStore(subscribe, () => taps.get(key), () => undefined);
  const needsAccount = useNeedsAccount();
  const on = tapped ?? server;
  async function set(next: boolean) {
    if (needsAccount()) return;
    taps.set(key, next);
    changed();
    const result = await save(next).catch((): FormState => ({ error: 'That didn’t save. Check your connection and try again.' }));
    if (result.error) {
      taps.set(key, !next);
      say(result.error);
    }
  }
  return { on, set, shift: Number(on) - Number(server) };
}

/** A choice between two sides. Null until the person has picked one. */
export function useVote(id: string, server: boolean | null, save: (take: boolean) => Promise<FormState>) {
  const key = `vote:${id}`;
  const tapped = useSyncExternalStore(subscribe, () => taps.get(key), () => undefined);
  const needsAccount = useNeedsAccount();
  const vote = tapped ?? server;
  async function set(take: boolean) {
    if (take === vote || needsAccount()) return;
    const before = taps.get(key);
    taps.set(key, take);
    changed();
    const result = await save(take).catch((): FormState => ({ error: 'Your vote didn’t save. Check your connection and try again.' }));
    if (result.error) {
      if (before === undefined) taps.delete(key); else taps.set(key, before);
      say(result.error);
    }
  }
  return { vote, set };
}
