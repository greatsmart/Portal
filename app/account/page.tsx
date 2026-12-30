import type { Metadata } from 'next';
import Link from 'next/link';
import { signOut } from '@/app/actions';
import { ListingGrid, RequestList } from '@/components/posts';
import { Avatar } from '@/components/person';
import { isLive } from '@/lib/supabase/config';
import { plural } from '@/lib/catalog';
import { findRequests, listingsBy, requestsBy, teamAccess } from '@/lib/data';
import { requireMe } from '@/lib/guard';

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
      <nav className="chips" aria-label="Account">
        <Link href={`/u/${person.handle}`}>See my page</Link>
        <Link href="/account/profile">Edit profile</Link>
        <Link href="/saved">Saved</Link>
        <Link href="/messages">Messages</Link>
        <Link href="/deals">Deals and receipts</Link>
        <Link href="/account/searches">Saved searches</Link>
        {(person.trades.length > 0 || listings.length > 0) && <Link href="/account/report">Your week</Link>}
        <Link href="/account/menu">QR menu</Link>
        <Link href="/account/security">Sign-in and security</Link>
        {team !== 'no' && <Link href="/team">Portal team</Link>}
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
