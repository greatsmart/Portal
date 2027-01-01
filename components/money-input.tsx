'use client';

import { groupDigits } from '@/lib/catalog';

/** A box for an amount. It writes 1500000 as 1,500,000 while somebody types. */
export const MoneyInput = ({ name, value, placeholder, id }: { name: string; value?: number | string | null; placeholder?: string; id?: string }) => (
  <input id={id} name={name} inputMode="numeric" autoComplete="off" placeholder={placeholder} defaultValue={value ? groupDigits(String(value)) : ''}
    onInput={(event) => {
      const box = event.currentTarget;
      const neat = groupDigits(box.value);
      if (neat === box.value) return;
      // Keep the cursor after the same digit, because adding a comma moves the text.
      const digits = box.value.slice(0, box.selectionStart ?? undefined).replace(/\D/g, '').length;
      box.value = neat;
      let at = 0;
      for (let seen = 0; at < neat.length && seen < digits; at++) if (/\d/.test(neat[at])) seen++;
      box.setSelectionRange(at, at);
    }} />
);
