'use client';

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, type ReactNode } from 'react';
import type { FormState } from '@/lib/types';
import { Icon } from './icons';

type Action = (state: FormState, form: FormData) => Promise<FormState>;
const Pending = createContext(false);

type Typed = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
/** What may be kept as a draft. Never passwords, codes, dates of birth or anything hidden. */
const typed = (form: HTMLFormElement) => [...form.elements].filter((item): item is Typed => {
  const { name, type } = item as Typed;
  return Boolean(name) && item.matches('input, textarea, select') && !['password', 'hidden', 'file'].includes(type) && !/^(code|born|confirm|agree)/.test(name);
});
const sets = { INPUT: () => HTMLInputElement.prototype, TEXTAREA: () => HTMLTextAreaElement.prototype, SELECT: () => HTMLSelectElement.prototype };

function keepDraft(form: HTMLFormElement, name: string) {
  const kept = typed(form).map((item) => [item.name, 'checked' in item && /checkbox|radio/.test(item.type) ? (item.checked ? item.value : null) : item.value]);
  try { sessionStorage.setItem(`draft:${name}`, JSON.stringify(kept)); } catch { /* Private windows may refuse storage. */ }
}
function dropDraft(name?: string) {
  if (name) try { sessionStorage.removeItem(`draft:${name}`); } catch { /* Nothing was kept. */ }
}
/** Puts a draft back through real input events, so fields that React controls notice it too. */
function bringBack(form: HTMLFormElement, kept: [string, string | null][]) {
  const left = [...kept];
  for (const item of typed(form)) {
    const at = left.findIndex(([name]) => name === item.name);
    if (at < 0) continue;
    const [, value] = left.splice(at, 1)[0];
    if ('checked' in item && /checkbox|radio/.test(item.type)) { if (item.checked !== (value !== null)) item.click(); continue; }
    // The browser may have put a choice back by itself without telling React, so a choice is always announced.
    if (value === null || (item.value === value && item.tagName !== 'SELECT')) continue;
    Object.getOwnPropertyDescriptor(sets[item.tagName as keyof typeof sets](), 'value')!.set!.call(item, value);
    item.dispatchEvent(new Event(item.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  }
}

/**
 * A form that keeps what was typed when something goes wrong, and says what happened.
 * `draft` names a form that is still filled in after a reload, going back or losing the connection, in this tab only.
 */
export function ActionForm({
  action, children, className, clearWhenDone = false, confirm, draft,
}: { action: Action; children: ReactNode; className?: string; clearWhenDone?: boolean; confirm?: string; draft?: string }) {
  const [state, dispatch, pending] = useActionState(async (before: FormState, data: FormData): Promise<FormState> => {
    try {
      const result = await action(before, data);
      if (result.done !== undefined) dropDraft(draft);
      return result;
    } catch (error) {
      // Next.js moves to another page by throwing. That means it worked.
      if (String((error as { digest?: unknown })?.digest ?? '').startsWith('NEXT_')) { dropDraft(draft); throw error; }
      return { error: 'That didn’t go through. Check your connection and tap again. What you typed is still here, and it won’t be sent twice.', at: Date.now() };
    }
  }, {});
  const form = useRef<HTMLFormElement>(null);
  const sending = useRef({ words: '', key: '' });

  useEffect(() => {
    if (clearWhenDone && state.done !== undefined) form.current?.reset();
  }, [state, clearWhenDone]);
  useEffect(() => {
    if (!draft) return;
    let kept: [string, string | null][] = [];
    try { kept = JSON.parse(sessionStorage.getItem(`draft:${draft}`) ?? '[]'); } catch { /* No draft. */ }
    if (!kept.length || !form.current) return;
    bringBack(form.current, kept);
    // Some fields appear only after another is filled in.
    const again = setTimeout(() => { if (form.current) bringBack(form.current, kept); }, 60);
    return () => clearTimeout(again);
  }, [draft]);

  return (
    <form
      ref={form} action={dispatch} className={className}
      onInput={draft ? (event) => keepDraft(event.currentTarget, draft) : undefined}
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        const data = new FormData(event.currentTarget);
        // The same words sent again carry the same key, so the server can tell a retry from something new.
        const words = JSON.stringify([...data].map(([name, value]) => [name, String(value)]));
        if (words !== sending.current.words || state.done !== undefined) sending.current = { words, key: crypto.randomUUID() };
        data.set('key', sending.current.key);
        startTransition(() => dispatch(data));
      }}
    >
      <Pending value={pending}>{children}</Pending>
      {confirm && <p className="hint">{confirm}</p>}
      <div aria-live="polite">
        {state.error && <p className="notice notice-bad">{state.error}</p>}
        {state.done && <p className="notice notice-good"><Icon name="check" />{state.done}</p>}
      </div>
    </form>
  );
}

/** `win` is what the button says when someone is about to press it: the good thing that happens next. */
export function Submit({ children, className = 'button', win }: { children: ReactNode; className?: string; win?: string }) {
  const pending = useContext(Pending);
  return (
    <button className={`${className}${win ? ' button-win' : ''}`} aria-disabled={pending} data-pending={pending || undefined}>
      {win ? <Win win={win}>{children}</Win> : children}
    </button>
  );
}
/** Two labels in one place. Screen readers hear only the first. */
export const Win = ({ win, children }: { win: string; children: ReactNode }) => (
  <>
    <span className="win"><span>{children}</span><span aria-hidden="true">{win}</span></span>
    <span className="win-send" aria-hidden="true"><Icon name="send" size={19} /></span>
  </>
);
