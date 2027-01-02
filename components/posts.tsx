import { ViewTransition } from 'react';
import Link from 'next/link';
import { blur } from '@/lib/blur';
import { CATEGORIES, factsText, timeShort, wantTone, type Category } from '@/lib/catalog';
import { money, placeText } from '@/lib/places';
import { photoUrl } from '@/lib/supabase/config';
import type { BuyerRequest, Listing } from '@/lib/types';
import { Icon, KindArt, factIcon } from './icons';
import { MessageSheet } from './message';
import { Avatar, Checked, NotChecked } from './person';
import { Price } from './price';
import { SaveButton } from './reactions';

/** Stands in for a photo when a listing has none. */
export const Art = ({ category }: { category: Category }) => (
  <div className="art" aria-hidden="true"><KindArt kind={category} /></div>
);

/** `near` leaves out the country, for lists where every place is in the same one. */
const Photo = ({ path, name, first }: { path: string; name?: string; first?: boolean }) => {
  // The title beside it already says what this is, so the picture adds nothing for a screen reader.
  const src = photoUrl(path);
  // Sample photos have a small copy for cards.
  const sizes = src.startsWith('/sample/') ? { srcSet: `${src.replace('/sample/', '/sample/small/')} 520w, ${src} 1024w`, sizes: '(max-width: 47rem) 50vw, 20rem' } : {};
  const picture = <img alt="" loading={first ? 'eager' : 'lazy'} fetchPriority={first ? 'high' : undefined} {...sizes} src={src} {...blur(path)} />;
  return name ? <ViewTransition name={name} share="photo" default="none">{picture}</ViewTransition> : picture;
};

/** `morph` lets the photo grow into the listing's page. Use it where each listing appears only once. */
export function ListingCard({ listing, near = false, morph = false, first = false }: { listing: Listing; near?: boolean; morph?: boolean; first?: boolean }) {
  const facts = factsText(listing);
  return (
    <li className="card">
      <div className="card-top">
        {listing.photos[0] ? <Photo path={listing.photos[0]} name={morph ? `photo-${listing.id}` : undefined} first={first} /> : <Art category={listing.category} />}
        <span className="tag">{CATEGORIES[listing.category].tag}</span>
        {listing.status !== 'active' && <span className="tag tag-off">{listing.status === 'taken' ? 'Taken' : 'Not showing'}</span>}
        {listing.seller.is_checked ? <Checked /> : <NotChecked />}
      </div>
      <div className="card-body">
        <p className="price"><Price of={listing} /></p>
        <h3><Link href={`/listing/${listing.id}`}>{listing.title}</Link></h3>
        <p className="quiet place"><Icon name="pin" size={16} />{placeText(listing, !near)}</p>
        <div className="card-foot">
          {facts.length > 0 ? (
            facts.slice(0, 2).map((fact) => <span key={fact} className="fact"><Icon name={factIcon(fact)} size={17} />{fact}</span>)
          ) : <span className="fact"><Avatar person={listing.seller} size="s" />{listing.seller.name}</span>}
        </div>
      </div>
      {listing.post && <SaveButton postId={listing.post.id} saved={Boolean(listing.saved)} round />}
    </li>
  );
}

export const ListingGrid = ({ items, near, morph }: { items: Listing[]; near?: boolean; morph?: boolean }) => (
  <ul className="grid">{items.map((l, i) => <ListingCard key={l.id} listing={l} near={near} morph={morph} first={morph && i === 0} />)}</ul>
);

/** What people want: the budget first, and a button to answer. `small` is for the side of the page. */
export function RequestList({ items, near = false, small = false }: { items: BuyerRequest[]; near?: boolean; small?: boolean }) {
  const budget = (r: BuyerRequest) => (r.budget === null ? 'Budget open' : `Up to ${money(r.budget, r.currency)}`);
  if (small) {
    return (
      <ul className="wants-small">
        {items.map((r) => (
          <li key={r.id} data-tone={wantTone(r.category)}><h3><Link href={`/requests/${r.id}`}>{r.title}</Link></h3><p><strong>{budget(r)}</strong></p><p className="quiet">{r.buyer.name} · {r.area || r.city}</p></li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="wants">
      {items.map((r) => (
        <li key={r.id} data-tone={wantTone(r.category)}>
          <p className="ask-top"><span className="ask-mark">{r.status === 'open' ? 'Request' : r.status === 'closed' ? 'Closed' : 'Hidden by Portal'}</span><strong>{budget(r)}</strong></p>
          <h3><Link href={`/requests/${r.id}`}>{r.title}</Link></h3>
          {r.details && <p className="wants-details">{r.details}</p>}
          <div className="wants-foot">
            <Avatar person={r.buyer} size="s" />
            <p><strong>{r.buyer.name}</strong> <span className="quiet">· {near ? r.area || r.city : placeText(r)} · <time dateTime={r.created_at} suppressHydrationWarning>{timeShort(r.created_at)}</time></span></p>
            {r.status === 'open' && <MessageSheet to={r.buyer} request={r} label="I can help" />}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function PostTabs({ now }: { now: 'post' | 'live' | 'sell' | 'request' }) {
  const tabs = [
    ['sell', '/sell', 'tag', 'Offer something'], ['request', '/requests/new', 'ask', 'Ask for something'],
    ['post', '/post/new', 'reels', 'Reel or update'], ['live', '/live/new', 'live', 'Go live'],
  ] as const;
  return (
    <nav className="tabs tabs-wide" aria-label="What are you posting?">
      {tabs.map(([key, href, icon, name]) => <Link key={key} href={href} aria-current={now === key ? 'page' : undefined}><Icon name={icon} size={19} />{name}</Link>)}
    </nav>
  );
}
export function Pager({ path, params, page, more }: { path: string; params: Record<string, string | undefined>; page: number; more: boolean }) {
  if (page === 1 && !more) return null;
  const to = (n: number) => {
    const query = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])));
    if (n > 1) query.set('page', String(n)); else query.delete('page');
    return `${path}?${query}`;
  };
  return (
    <nav className="pager" aria-label="Pages">
      {page > 1 && <Link className="button button-quiet" href={to(page - 1)}>Newer</Link>}
      {more && <Link className="button button-quiet" href={to(page + 1)}>Show more</Link>}
    </nav>
  );
}
