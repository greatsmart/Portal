import Link from 'next/link';
import { CAMPUSES, type Campus } from '@/lib/catalog';
import { KindArt } from './icons';

/** Each school, with how many rooms are on offer near it right now. */
export const CampusCards = ({ counts, now }: { counts: Record<Campus, number>; now?: Campus }) => (
  <nav className="campuses" aria-label="Schools">
    {(Object.keys(CAMPUSES) as Campus[]).map((key) => (
      <Link key={key} href={`/campus?school=${key}`} aria-current={key === now ? 'page' : undefined}>
        <span className="kind-icon"><KindArt kind="campus" /></span>
        <span><strong>{CAMPUSES[key].name}</strong><small>{counts[key] === 0 ? 'No rooms yet' : counts[key] === 1 ? '1 room or flatshare' : `${counts[key]} rooms and flatshares`}</small></span>
      </Link>
    ))}
  </nav>
);
