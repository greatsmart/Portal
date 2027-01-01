import Link from 'next/link';
import { EXPLORE } from '@/lib/menu';
import type { Person } from '@/lib/types';
import { Icon, KindArt } from './icons';
import { NavLink } from './nav';
import { Avatar } from './person';

const KINDS = EXPLORE.flatMap((group) => group.items).filter((item) => item.kind && !['requests', 'everything'].includes(item.kind));

/** The menu on the left of wide screens. Phones have the same places in the bar at the bottom and on Explore. */
export const Side = ({ person, place, saved, unread }: { person: Person | null; place: string; saved: number; unread: number }) => (
  <div className="side">
    <nav aria-label="Main">
      <ul>
        <li><NavLink href="/"><Icon name="home" />Home</NavLink></li>
        <li><NavLink href="/browse" also={['/listing', '/find']}><Icon name="search" />Explore</NavLink></li>
        <li><NavLink href="/reels" also={['/live']}><Icon name="reels" />Reels</NavLink></li>
        <li><NavLink href="/requests"><Icon name="wanted" />Wanted now</NavLink></li>
        {person && <li><NavLink href="/saved"><Icon name="save" />Saved{saved > 0 && <span className="side-count">{saved}</span>}</NavLink></li>}
        {person && <li><NavLink href="/messages"><Icon name="comment" />Messages{unread > 0 && <span className="side-count side-new">{unread}<span className="sr"> new</span></span>}</NavLink></li>}
      </ul>
      <h2>Browse by kind</h2>
      <ul className="side-kinds">{KINDS.map((item) => <li key={item.href}><Link href={item.href}><KindArt kind={item.kind!} />{item.name}</Link></li>)}</ul>
    </nav>
    {person && (
      <nav className="side-me" aria-label="Your account">
        <Link href="/account"><Avatar person={person} size="s" /><span><strong>{person.name}</strong><small>{place}</small></span></Link>
        <Link className="round" href="/account#settings"><Icon name="gear" size={20} /><span className="sr">Settings</span></Link>
      </nav>
    )}
  </div>
);
