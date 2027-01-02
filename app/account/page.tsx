import type { Metadata } from 'next';
import Link from 'next/link';
import { signOut } from '@/app/actions';
import { Icon, KindArt, type IconName } from '@/components/icons';
import { ThemeButton } from '@/components/look';
import { PlaceList } from '@/components/menu';
import { MessageSheet } from '@/components/message';
import { Avatar, Checked } from '@/components/person';
import { ListingGrid, RequestList } from '@/components/posts';
import { Price } from '@/components/price';
import { SaveButton } from '@/components/reactions';
import { plural } from '@/lib/catalog';
import { findRequests, myDeals, getFeed, myReport, mySearches, listingsBy, myHiddenPosts, requestsBy, savedCount, teamAccess } from '@/lib/data';
import { requireMe } from '@/lib/guard';
import { HELP } from '@/lib/menu';
import { placeOf } from '@/lib/places';
import { isLive, photoUrl } from '@/lib/supabase/config';

export const metadata: Metadata = { title: 'You' };

export default async function Account() {
  const person = await requireMe('/account');
  const [listings, requests, matching, team, saved, total, deals, searches, report, hidden] = await Promise.all([
    listingsBy(person.id, true), requestsBy(person.id),
    person.trades.length ? findRequests({ categories: person.trades, country: person.country ?? undefined }, 5) : null, teamAccess(),
    getFeed({ saved: true }), savedCount(), myDeals(), mySearches(), myReport(), myHiddenPosts(person.id),
  ]);
  const helpful = matching?.items.filter((r) => r.buyer_id !== person.id) ?? [];
  const kept = saved.items.flatMap((post) => { const listing = post.listing ?? post.tagged; return listing ? [{ post, listing }] : []; }).slice(0, 3);
  const stats: [string, IconName, number, string][] = [['/saved', 'save', total, 'Saved'], ['/deals', 'deal', deals.length, 'Deals and receipts'], ['/account/searches', 'bell', searches.length, 'Saved searches']];
  const active = listings.filter((l) => l.status === 'active').length;
  const tools: [string, IconName, string, string, string][] = [
    ['/account/report', 'chart', 'Your week', `${plural(report?.now.visitors ?? 0, 'visitor')} this week · ${plural(active, 'active listing')}`, 'amber'],
    ['/account/menu', 'qr', 'QR menu', 'A menu or price list people can scan', 'blue'],
    ['/account/plan', 'card', 'Your plan', 'What you have now, and what is coming', 'blue'],
  ];
  const settings: typeof tools = [
    ['/account/checks', 'check', 'Confirm who you are', 'Your phone number and identity check', 'teal'],
    ['/account/look', 'moon', 'Dark mode and text size', 'How Portal looks on this device', 'teal'],
    ['/account/security', 'shield', 'Sign-in and security', 'Two-step sign-in, password and devices', 'teal'],
  ];
  const rows = (items: typeof tools) => (
    <ul className="rows">{items.map(([href, icon, name, text, tone]) => <li key={href} data-tone={tone}><span className="rows-icon"><Icon name={icon} size={21} /></span><div><h3><Link href={href}>{name}</Link></h3><p className="quiet">{text}</p></div><Icon name="right" size={18} /></li>)}</ul>
  );
  return (
    <div className="column page you-page">
      <div className="page-head"><h1>You</h1><div className="page-do"><ThemeButton /><Link className="round" href="#settings"><Icon name="gear" /><span className="sr">Settings</span></Link></div></div>
      <section className="me-card">
        <Avatar person={person} size="l" />
        <div><h2><Link href={`/u/${person.handle}`}>{person.name}</Link></h2><p className="quiet">{person.city || placeOf(person)} · Member since {new Date(person.created_at).getFullYear()}</p>{person.is_checked && <Checked />}</div>
        <Link className="button button-quiet button-small" href="/account/profile">Edit profile</Link>
      </section>
      <nav className="stats" aria-label="Yours">{stats.map(([href, icon, n, name]) => <Link key={href} href={href}><Icon name={icon} /><strong>{n}</strong><span>{name}</span></Link>)}</nav>
      {kept.length > 0 && (
        <section>
          <div className="section-head"><h2>Saved listings</h2><Link href="/saved">See all</Link></div>
          <ul className="kept">
            {kept.map(({ post, listing }) => (
              <li key={post.id}>
                {listing.photos[0] ? <img src={photoUrl(listing.photos[0])} alt="" loading="lazy" /> : <span className="art-thumb"><KindArt kind={listing.category} /></span>}
                <div>{post.author.is_checked && <Checked />}<h3><Link href={`/listing/${listing.id}`}>{listing.title}</Link></h3><p className="price"><Price of={listing} /></p><p className="quiet">{listing.area || listing.city}</p></div>
                <SaveButton postId={post.id} saved={post.saved} round />
                <MessageSheet to={post.author} listing={listing} label="Message" hide className="round kept-chat" />
              </li>
            ))}
          </ul>
        </section>
      )}
      {helpful.length > 0 && <section><h2>Requests you could help with</h2><RequestList items={helpful} /></section>}
      <section><h2>Selling and tools</h2>{rows(tools)}</section>
      <section id="settings"><h2>Settings</h2>{rows(settings)}</section>
      {team !== 'no' && <section className="group"><h2>Team</h2><PlaceList items={[{ href: '/team', name: 'Portal team', icon: 'shield' }]} /></section>}
      <section>
        <div className="section-head"><h2>Your listings</h2><Link href="/sell">Post a listing</Link></div>
        {listings.length ? <ListingGrid items={listings} /> : <p className="empty">You haven’t posted anything yet.</p>}
      </section>
      <section>
        <div className="section-head"><h2>Your requests</h2><Link href="/requests/new">Post a request</Link></div>
        {requests.length ? <RequestList items={requests} /> : <p className="empty">You haven’t asked for anything yet.</p>}
      </section>
      {hidden.length > 0 && (
        <section>
          <h2>Updates and reels that aren’t showing</h2>
          <ul className="inbox">{hidden.map((p) => <li key={p.id}><div><Link href={`/p/${p.id}`}>{p.body.slice(0, 80) || (p.video ? 'Reel' : 'Photo post')}</Link></div></li>)}</ul>
        </section>
      )}
      <nav className="groups" aria-label="Rules and privacy"><details className="group group-more"><summary>Rules, privacy and deleting your account</summary><PlaceList items={HELP} /></details></nav>
      {isLive && <form action={signOut}><button className="button button-quiet">Sign out</button></form>}
    </div>
  );
}
