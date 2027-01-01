import { ViewTransition } from 'react';
import Link from 'next/link';
import { blur } from '@/lib/blur';
import { CATEGORIES, factsText, priceText, timeAgo, type Category } from '@/lib/catalog';
import { money, placeText } from '@/lib/places';
import { photoUrl } from '@/lib/supabase/config';
import type { BuyerRequest, Listing } from '@/lib/types';
import { Icon, KindIcon, factIcon } from './icons';
import { Avatar, Checked, PersonName } from './person';
import { SaveButton } from './reactions';

/** Stands in for a photo when a listing has none. */
export const Art = ({ category, size = 72 }: { category: Category; size?: number }) => (
  <div className={`art art-${category}`} aria-hidden="true"><KindIcon category={category} size={size} /></div>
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
        {listing.status !== 'active' && <span className="tag tag-off">{listing.status === 'taken' ? 'Taken' : 'Hidden by Portal'}</span>}
        {listing.seller.is_checked && <Checked />}
      </div>
      <div className="card-body">
        <p className="price">{priceText(listing.price, listing.price_unit, listing.currency)}</p>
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

export function RequestList({ items, near = false }: { items: BuyerRequest[]; near?: boolean }) {
  return (
    <ul className="requests">
      {items.map((r) => (
        <li key={r.id}>
          <span className={`request-icon art-${r.category}`}><KindIcon category={r.category} size={26} /></span>
          <div>
            <h3><Link href={`/requests/${r.id}`}>{r.title}</Link></h3>
            <p className="quiet"><PersonName person={r.buyer} /> in {placeText(r, !near)}, {timeAgo(r.created_at)}</p>
          </div>
          <p className="price">{r.budget === null ? 'Budget open' : `Up to ${money(r.budget, r.currency)}`}</p>
          {r.status !== 'open' && <span className="tag tag-off">{r.status === 'closed' ? 'Closed' : 'Hidden by Portal'}</span>}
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
