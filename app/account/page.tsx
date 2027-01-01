import type { Metadata } from 'next';
import Link from 'next/link';
import { signOut } from '@/app/actions';
import { ListingGrid, RequestList } from '@/components/posts';
import { PlaceList } from '@/components/menu';
import { Avatar } from '@/components/person';
import { isLive } from '@/lib/supabase/config';
import { plural } from '@/lib/catalog';
import { findRequests, listingsBy, requestsBy, teamAccess } from '@/lib/data';
import { requireMe } from '@/lib/guard';
import { HELP, MINE } from '@/lib/menu';

export const metadata: Metadata = { title: 'Your account' };

export default async function Account() {
  const person = await requireMe('/account');
  const [listings, requests, matching, team] = await Promise.all([
    listingsBy(person.id, true), requestsBy(person.id),
    person.trades.length ? findRequests({ categories: person.trades, country: person.country ?? undefined }, 5) : null, teamAccess(),
  ]);
  const helpful = matching?.items.filter((r) => r.buyer_id !== person.id) ?? [];
  return (
    <div className="wrap page">
      <div className="section-head">
        <div className="seller"><Avatar person={person} size="l" /><div><h1>{person.name}</h1><p className="quiet">{plural(person.followers, 'follower')}</p></div></div>
        {isLive && <form action={signOut}><button className="button button-quiet">Sign out</button></form>}
      </div>
      <nav className="groups" aria-label="Account">
        {MINE.map((group) => (
          <section key={group.name} className="group"><h2>{group.name}</h2>
            <PlaceList items={group.name === 'Yours' ? [{ href: `/u/${person.handle}`, name: 'See my page', icon: 'user' as const }, ...group.items] : group.items} /></section>
        ))}
        {team !== 'no' && <section className="group"><h2>Team</h2><PlaceList items={[{ href: '/team', name: 'Portal team', icon: 'shield' }]} /></section>}
        <details className="group group-more"><summary>Rules, privacy and deleting your account</summary><PlaceList items={HELP} /></details>
      </nav>
      {helpful.length > 0 && <section className="section"><h2>Requests you could help with</h2><RequestList items={helpful} /></section>}
      <section className="section">
        <div className="section-head"><h2>Your listings</h2><Link href="/sell">Post a listing</Link></div>
        {listings.length ? <ListingGrid items={listings} /> : <p className="empty">You haven’t posted anything yet.</p>}
      </section>
      <section className="section">
        <div className="section-head"><h2>Your requests</h2><Link href="/requests/new">Post a request</Link></div>
        {requests.length ? <RequestList items={requests} /> : <p className="empty">You haven’t asked for anything yet.</p>}
      </section>
    </div>
  );
}
