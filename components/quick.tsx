'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as Key } from 'react';
import { ACTIONS, EXPLORE, HELP, MINE, type Place } from '@/lib/menu';
import { Icon, KindIcon } from './icons';
import { flipTheme } from './look';
import { say } from './viewer';

type Item = Place & { group: string; run?: () => void };
const flat = (groups: { name: string; items: Place[] }[], group?: string): Item[] => groups.flatMap((g) => g.items.map((item) => ({ ...item, group: group ?? g.name })));

/** The quick menu: one box that searches Portal, opens any page and does common things. Ctrl K, ⌘ K or / opens it. */
export function Quick({ navon, member }: { navon: boolean; member: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [words, setWords] = useState('');
  const [at, setAt] = useState(0);
  const [hint, setHint] = useState('');

  const show = () => { if (dialog.current?.open) return; setWords(''); setAt(0); setOpen(true); dialog.current?.showModal(); };
  useEffect(() => {
    setHint(/mac|iphone|ipad/i.test(navigator.platform) ? '⌘ K' : 'Ctrl K');
    const key = (event: KeyboardEvent) => {
      const typing = (event.target as Element)?.closest?.('input, textarea, select, [contenteditable]');
      if ((event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) || (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey)) { event.preventDefault(); show(); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);

  const all = useMemo<Item[]>(() => [
    ...ACTIONS.map((item) => ({ ...item, group: 'Do' })),
    { href: '#look', name: 'Switch light or dark', icon: 'moon' as const, group: 'Do', run: () => say(flipTheme() ? 'Dark mode is on.' : 'Dark mode is off.') },
    ...flat(EXPLORE, 'Find'), ...(member ? flat(MINE, 'Yours') : [{ href: '/join', name: 'Join Portal', icon: 'user' as const, group: 'Yours' }, { href: '/sign-in', name: 'Sign in', icon: 'door' as const, group: 'Yours' }]),
    ...HELP.map((item) => ({ ...item, group: 'Help and rules' })),
  ].filter((item) => navon || !('navon' in item)), [navon, member]);
  const typed = words.trim().toLowerCase();
  const found = useMemo<Item[]>(() => {
    if (!typed) return all.filter((item) => item.group === 'Do' || item.kind).slice(0, 9);
    const parts = typed.split(/\s+/);
    return [
      { href: `/browse?q=${encodeURIComponent(words.trim())}`, name: `Search for “${words.trim()}”`, icon: 'search', group: 'Search' },
      ...all.filter((item) => parts.every((part) => item.name.toLowerCase().includes(part))).slice(0, 7),
    ];
  }, [typed, words, all]);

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
    <>
      <button type="button" className="tool quick-open" onClick={show} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K">
        <Icon name="search" /><span className="quick-word">Search</span><kbd aria-hidden="true">{hint}</kbd>
      </button>
      <dialog ref={dialog} className="quick" aria-label="Search and quick menu" onClose={() => setOpen(false)} onClick={(event) => { if (event.target === dialog.current) dialog.current?.close(); }}>
        {open && (
          <div>
            <div className="quick-bar">
              <Icon name="search" />
              <input autoFocus type="search" enterKeyHint="go" role="combobox" aria-expanded="true" aria-controls="quick-list" aria-activedescendant={`quick-${at}`} aria-label="Search Portal or go to a page"
                placeholder="What do you need?" value={words} onChange={(event) => { setWords(event.target.value); setAt(0); }} onKeyDown={key} maxLength={80} autoComplete="off" />
              <button type="button" className="round" onClick={() => dialog.current?.close()}><Icon name="close" /><span className="sr">Close</span></button>
            </div>
            <ul id="quick-list" role="listbox" aria-label="Results" ref={list}>
              {found.map((item, i) => (
                <li key={`${item.group}${item.href}`} id={`quick-${i}`} role="option" aria-selected={i === at} onPointerMove={() => setAt(i)} onClick={() => go(item)}>
                  {item.kind ? <span className={`menu-icon art-${item.kind}`}><KindIcon category={item.kind} size={20} /></span> : <span className="menu-icon"><Icon name={item.icon ?? 'right'} size={20} /></span>}
                  <span>{item.name}</span><small>{item.group}</small>
                </li>
              ))}
            </ul>
            <p className="quick-keys" aria-hidden="true"><span><kbd>↑</kbd> <kbd>↓</kbd> choose</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></p>
          </div>
        )}
      </dialog>
    </>
  );
}
