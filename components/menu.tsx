'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { EXPLORE, MINE, type Place } from '@/lib/menu';
import type { Person } from '@/lib/types';
import { Icon, KindIcon } from './icons';
import { LookSwitch } from './look';
import { Avatar } from './person';

const PlaceIcon = ({ place }: { place: Place }) => (place.kind
  ? <span className={`menu-icon art-${place.kind}`}><KindIcon category={place.kind} size={20} /></span>
  : <span className="menu-icon"><Icon name={place.icon ?? 'right'} size={20} /></span>);

export const PlaceList = ({ items, here }: { items: Place[]; here?: string }) => (
  <ul>{items.map((place) => <li key={place.href}><Link href={place.href} aria-current={here === place.href ? 'page' : undefined}><PlaceIcon place={place} />{place.name}</Link></li>)}</ul>
);

type Point = { x: number; y: number };
/** True when `p` is inside the triangle a, b, c. */
const inside = (p: Point, a: Point, b: Point, c: Point) => {
  const side = (q: Point, r: Point) => (p.x - r.x) * (q.y - r.y) - (q.x - r.x) * (p.y - r.y);
  const s = [side(a, b), side(b, c), side(c, a)];
  return !(s.some((n) => n < 0) && s.some((n) => n > 0));
};

/**
 * A button that opens a panel. With a mouse it also opens on hover, and it stays open while the pointer travels
 * towards the panel, even when it crosses other links on the way.
 */
function Dropdown({ button, label, className, panelClass, current, children }: {
  button: ReactNode; label?: string; className: string; panelClass: string; current?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const byHover = useRef(false);
  const id = useId();
  const here = usePathname();
  useEffect(() => { setOpen(false); }, [here]);

  useEffect(() => {
    if (!open) return;
    let left: Point | null = null;
    let closing: ReturnType<typeof setTimeout> | undefined;
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !byHover.current || !panel.current || !trigger.current) return;
      const p = { x: event.clientX, y: event.clientY };
      if (root.current?.contains(event.target as Node)) { left = p; clearTimeout(closing); closing = undefined; return; }
      const box = panel.current.getBoundingClientRect();
      if (left && p.y < box.top + 4 && inside(p, { x: left.x, y: left.y - 6 }, { x: box.left - 12, y: box.top }, { x: box.right + 12, y: box.top })) {
        // On the way. Close only if the pointer stops here.
        clearTimeout(closing);
        closing = setTimeout(() => setOpen(false), 350);
        return;
      }
      closing ??= setTimeout(() => setOpen(false), 120);
    };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    const away = (event: Event) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointermove', move);
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    return () => {
      clearTimeout(closing);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
    };
  }, [open]);

  return (
    <div className="drop" ref={root}
      onPointerEnter={(event) => { if (event.pointerType === 'mouse' && !open) { byHover.current = true; setOpen(true); } }}>
      <button ref={trigger} type="button" className={className} aria-expanded={open} aria-controls={id} data-current={current || undefined}
        onClick={() => { if (open && byHover.current) byHover.current = false; else { byHover.current = false; setOpen(!open); } }}>{button}{label && <span className="sr">{label}</span>}</button>
      <div ref={panel} id={id} className={`drop-panel ${panelClass}`} data-open={open || undefined} inert={!open}
        onClick={(event) => { if ((event.target as Element).closest('a')) setOpen(false); }}>{children}</div>
    </div>
  );
}

export function ExploreMenu({ navon }: { navon: boolean }) {
  const here = usePathname();
  const current = ['/browse', '/listing', '/campus', '/requests', '/navon', '/live', '/find'].some((path) => here === path || here.startsWith(`${path}/`));
  return (
    <Dropdown className="top-drop" panelClass="mega" current={current} button={<><Icon name="search" size={19} />Explore<Icon name="down" size={15} /></>}>
      {EXPLORE.map((group) => (
        <section key={group.name}><h2>{group.name}</h2><PlaceList items={group.items.filter((place) => navon || !place.navon)} here={here} /></section>
      ))}
    </Dropdown>
  );
}

export function YouMenu({ person, signOut }: { person: Person; signOut: ReactNode }) {
  const here = usePathname();
  return (
    <Dropdown label="Your account" className="tool-me" panelClass="you" current={here.startsWith('/account')} button={<Avatar person={person} size="s" />}>
      <Link className="you-head" href={`/u/${person.handle}`}><Avatar person={person} /><span><strong>{person.name}</strong><span>See my page</span></span></Link>
      {MINE.map((group) => <section key={group.name}><h2>{group.name}</h2><PlaceList items={group.items.filter((place) => place.href !== '/account/look')} here={here} /></section>)}
      <LookSwitch compact />
      {signOut}
    </Dropdown>
  );
}
