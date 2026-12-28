'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { FormState, Person } from '@/lib/types';

const Viewer = createContext<Person | null>(null);
export const ViewerProvider = ({ person, children }: { person: Person | null; children: ReactNode }) => <Viewer value={person}>{children}</Viewer>;
export const useViewer = () => useContext(Viewer);

// What the person has just tapped, shown everywhere at once and before the server answers.
const taps = new Map<string, boolean>();
let notice = '';
let clearing: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export function say(message: string) {
  notice = message;
  clearTimeout(clearing);
  clearing = setTimeout(() => { notice = ''; changed(); }, 3500);
  changed();
}
export function Notices() {
  const message = useSyncExternalStore(subscribe, () => notice, () => '');
  return <div className="toast" role="status" data-on={message ? true : undefined}>{message}</div>;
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
