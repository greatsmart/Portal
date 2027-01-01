'use client';

import { useEffect, useState } from 'react';
import { Icon } from './icons';
import { say } from './viewer';
import { LOOK, readLook, type Look } from '@/lib/look';

const saved = () => readLook(document.cookie.split('; ').find((c) => c.startsWith(`${LOOK}=`))?.slice(LOOK.length + 1));
function wear(look: Look) {
  const root = document.documentElement;
  root.dataset.theme = look.theme;
  root.dataset.text = look.text;
  document.cookie = `${LOOK}=${look.theme}.${look.text}; path=/; max-age=31536000; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`;
  dispatchEvent(new Event('look'));
}
export function flipTheme() {
  const dark = document.documentElement.dataset.theme === 'dark' || (document.documentElement.dataset.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  wear({ ...saved(), theme: dark ? 'light' : 'dark' });
  return !dark;
}

const THEMES = { auto: 'Same as my device', light: 'Light', dark: 'Dark' } as const;
const SIZES = { normal: 'Normal', large: 'Large', huge: 'Very large' } as const;

/** Dark mode and text size. The change shows at once. */
export function LookSwitch() {
  const [look, setLook] = useState<Look>({ theme: 'auto', text: 'normal' });
  useEffect(() => {
    const read = () => setLook(saved());
    read();
    addEventListener('look', read);
    return () => removeEventListener('look', read);
  }, []);
  const group = <K extends keyof Look>(name: K, title: string, options: Record<Look[K], string>) => (
    <fieldset>
      <legend className="label">{title}</legend>
      <div className="seg">
        {(Object.entries(options) as [Look[K], string][]).map(([value, label]) => (
          <label key={value}><input type="radio" name={name} checked={look[name] === value} onChange={() => wear({ ...look, [name]: value })} />
            <span>{label}</span></label>
        ))}
      </div>
    </fieldset>
  );
  return <div className="look stack">{group('theme', 'Colours', THEMES)}{group('text', 'Text size', SIZES)}</div>;
}

/** One tap between light and dark. */
export const ThemeButton = () => (
  <button type="button" className="round" onClick={() => say(flipTheme() ? 'Dark mode is on.' : 'Dark mode is off.')}><Icon name="moon" /><span className="sr">Switch light or dark</span></button>
);
