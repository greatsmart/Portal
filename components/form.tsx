'use client';

import { createContext, startTransition, useActionState, useContext, useEffect, useRef, type ReactNode } from 'react';
import type { FormState } from '@/lib/types';

type Action = (state: FormState, form: FormData) => Promise<FormState>;
const Pending = createContext(false);

/** A form that keeps what was typed when something goes wrong, and says what happened. */
export function ActionForm({
  action, children, className, clearWhenDone = false, confirm,
}: { action: Action; children: ReactNode; className?: string; clearWhenDone?: boolean; confirm?: string }) {
  const [state, dispatch, pending] = useActionState(action, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (clearWhenDone && state.done !== undefined) form.current?.reset();
  }, [state, clearWhenDone]);

  return (
    <form
      ref={form} action={dispatch} className={className}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (!pending) startTransition(() => dispatch(data));
      }}
    >
      <Pending value={pending}>{children}</Pending>
      {confirm && <p className="hint">{confirm}</p>}
      <div aria-live="polite">
        {state.error && <p className="notice notice-bad">{state.error}</p>}
        {state.done && <p className="notice notice-good">{state.done}</p>}
      </div>
    </form>
  );
}

export function Submit({ children, className = 'button' }: { children: ReactNode; className?: string }) {
  const pending = useContext(Pending);
  return <button className={className} aria-disabled={pending} data-pending={pending || undefined}>{children}</button>;
}
