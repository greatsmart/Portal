'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as Key } from 'react';
import { ACTIONS, EXPLORE, HELP, MINE, type Place } from '@/lib/menu';
import { Icon, KindArt } from './icons';
import { flipTheme } from './look';
import { askNavonAbout } from './navon-panel';
import { say } from './viewer';

type Item = Place & { group: string; run?: () => void };
const flat = (groups: { name: string; items: Place[] }[], group?: string): Item[] => groups.flatMap((g) => g.items.map((item) => ({ ...item, group: group ?? g.name })));

/** Words that read like a wish, such as “2-bed in Woji under 1.5m”, are for Navon first. */
const wish = (words: string) => /\b(under|below|near|for|who|need|want|cheap\w*|somebody|someone)\b|\d\s*(k|m)\b/i.test(words) || words.split(/\s+/).length > 3;
const EXAMPLES = ['2-bed flat in Woji under 1.5m', 'Used laptop under 400k', 'A room near UNIPORT'];

/** The quick menu behind the search bar: it searches Portal, asks Navon, opens any page and does common things. Ctrl K, ⌘ K or / opens it. */
export function Quick({ navon, member }: { navon: boolean; member: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [words, setWords] = useState('');
  const [at, setAt] = useState(0);

  const show = (start = '') => { if (dialog.current?.open) return; setWords(start); setAt(0); setOpen(true); dialog.current?.showModal(); };
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const typing = (event.target as Element)?.closest?.('input, textarea, select, [contenteditable]');
      if ((event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) || (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey)) { event.preventDefault(); show(); }
    };
    const asked = (event: Event) => show((event as CustomEvent<string>).detail);
    addEventListener('keydown', key);
    addEventListener('portal:quick', asked);
    return () => { removeEventListener('keydown', key); removeEventListener('portal:quick', asked); };
  }, []);

  const all = useMemo<Item[]>(() => [
    ...ACTIONS.map((item) => ({ ...item, group: 'Do' })),
    { href: '#look', name: 'Switch light or dark', icon: 'moon' as const, group: 'Do', run: () => say(flipTheme() ? 'Dark mode is on.' : 'Dark mode is off.') },
    ...flat(EXPLORE, 'Find'), ...(member ? flat(MINE, 'Yours') : [{ href: '/join', name: 'Join Portal', icon: 'user' as const, group: 'Yours' }, { href: '/sign-in', name: 'Sign in', icon: 'door' as const, group: 'Yours' }]),
    ...HELP.map((item) => ({ ...item, group: 'Help and rules' })),
  ].filter((item) => navon || !('navon' in item)), [navon, member]);
  const typed = words.trim().toLowerCase();
  const found = useMemo<Item[]>(() => {
    const navonFor = (text: string): Item[] => (navon ? [{ href: `#navon-${text}`, name: text, icon: 'spark', group: 'Ask Navon', run: () => askNavonAbout(text) }] : []);
    if (!typed) return [...EXAMPLES.flatMap(navonFor), ...all.filter((item) => item.kind)].slice(0, 9);
    const parts = typed.split(/\s+/);
    const search: Item[] = [{ href: `/browse?q=${encodeURIComponent(words.trim())}`, name: `Search for “${words.trim()}”`, icon: 'search', group: 'Search' }];
    const ask = navonFor(words.trim()).map((item) => ({ ...item, name: `Ask Navon: “${words.trim()}”`, group: 'AI helper' }));
    return [
      ...(wish(typed) ? [...ask, ...search] : [...search, ...ask]),
      ...all.filter((item) => parts.every((part) => item.name.toLowerCase().includes(part))).slice(0, 7),
    ];
  }, [typed, words, all, navon]);

  function go(item: Item) {
    dialog.current?.close();
    if (item.run) item.run(); else router.push(item.href);
  }
  function key(event: Key) {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step) {
      event.preventDefault();
      const next = (at + step + found.length) % found.length;
      setAt(next);
      list.current?.querySelectorAll('[role="option"]')[next]?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter' && found[at] && !event.nativeEvent.isComposing) { event.preventDefault(); go(found[at]); }
  }

  return (
      <dialog ref={dialog} className="quick" aria-label="Search and quick menu" onClose={() => setOpen(false)} onClick={(event) => { if (event.target === dialog.current) dialog.current?.close(); }}>
        {open && (
          <div>
            <div className="quick-bar">
              <Icon name="search" />
              <input autoFocus type="search" enterKeyHint="go" role="combobox" aria-expanded="true" aria-controls="quick-list" aria-activedescendant={`quick-${at}`} aria-label="Search Portal or go to a page"
                placeholder={navon ? 'Search, or ask Navon' : 'What do you need?'} value={words} onChange={(event) => { setWords(event.target.value); setAt(0); }} onKeyDown={key} maxLength={80} autoComplete="off" />
              <button type="button" className="round" onClick={() => dialog.current?.close()}><Icon name="close" /><span className="sr">Close</span></button>
            </div>
            <ul id="quick-list" role="listbox" aria-label="Results" ref={list}>
              {found.map((item, i) => (
                <li key={`${item.group}${item.href}`} id={`quick-${i}`} role="option" aria-selected={i === at} onPointerMove={() => setAt(i)} onClick={() => go(item)}>
                  {item.kind ? <span className="menu-icon"><KindArt kind={item.kind} /></span> : <span className="menu-icon"><Icon name={item.icon ?? 'right'} size={20} /></span>}
                  <span>{item.name}</span><small>{item.group}</small>
                </li>
              ))}
            </ul>
            <p className="quick-keys" aria-hidden="true"><span><kbd>↑</kbd> <kbd>↓</kbd> choose</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></p>
          </div>
        )}
      </dialog>
  );
}
