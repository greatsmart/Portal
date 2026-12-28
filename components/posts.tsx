import Link from 'next/link';
import { CATEGORIES, naira, priceText, timeAgo } from '@/lib/catalog';
import { photoUrl } from '@/lib/supabase/config';
import type { BuyerRequest, Listing, Person } from '@/lib/types';
import { Sign } from './sign';

export function Checked() {
  return (
    <span className="checked">
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="m3 8.5 3.2 3.2L13 5" fill="none" stroke="currentColor" strokeWidth="2.6" /></svg>
      Checked
    </span>
  );
}

export const PersonName = ({ person }: { person: Person }) => (
  <span className="person">{person.name}{person.is_checked && <Checked />}</span>
);

export function ListingCard({ listing }: { listing: Listing }) {
  return (
    <li className="card">
      {listing.photos[0]
        ? <img className="card-photo" src={photoUrl(listing.photos[0])} alt="" loading="lazy" />
        : <Sign category={listing.category} />}
      <h3><Link href={`/listing/${listing.id}`}>{listing.title}</Link></h3>
      <p className="price">{priceText(listing.price, listing.price_unit)}</p>
      <p className="quiet">{listing.area}</p>
      <p className="card-seller"><PersonName person={listing.seller} /></p>
      {listing.status !== 'active' && <p className="stamp">{listing.status === 'taken' ? 'Taken' : 'Hidden by Portal'}</p>}
    </li>
  );
}

export const ListingGrid = ({ items }: { items: Listing[] }) => (
  <ul className="grid">{items.map((l) => <ListingCard key={l.id} listing={l} />)}</ul>
);

export function RequestList({ items }: { items: BuyerRequest[] }) {
  return (
    <ul className="requests">
      {items.map((r) => (
        <li key={r.id}>
          <div>
            <h3><Link href={`/requests/${r.id}`}>{r.title}</Link></h3>
            <p className="quiet">{CATEGORIES[r.category].name} in {r.area}, posted {timeAgo(r.created_at)}</p>
          </div>
          <p className="price">{r.budget === null ? 'Budget open' : `Up to ${naira(r.budget)}`}</p>
          {r.status !== 'open' && <p className="stamp">{r.status === 'closed' ? 'Closed' : 'Hidden by Portal'}</p>}
        </li>
      ))}
    </ul>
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
