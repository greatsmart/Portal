import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { Pager, RequestList } from '@/components/posts';
import { GROUPS, CATEGORIES, isCategory, isGroup, type Group } from '@/lib/catalog';
import { findRequests, me } from '@/lib/data';
import { myPlace } from '@/lib/my-place';
import { isCountry, placeName } from '@/lib/places';

export const metadata: Metadata = { title: 'Wanted now' };

export default async function Requests({ searchParams }: PageProps<'/requests'>) {
  const raw = await searchParams;
  const [person, mine] = await Promise.all([me(), myPlace()]);
  const category = isCategory(raw.category) ? raw.category : undefined;
  const group = !category && isGroup(raw.group) ? raw.group : undefined;
  const forMe = raw.for === 'me' && person?.trades.length ? person.trades : undefined;
  // The place at the top of the page decides where to look. A country in the address wins, because it is a choice too.
  const place = raw.country === undefined ? { country: mine.country, city: mine.city } : { country: isCountry(raw.country) ? raw.country : undefined, city: undefined };
  const where = raw.country === undefined ? undefined : place.country ?? 'any';
  const link = (extra: Record<string, string>) => `/requests?${new URLSearchParams({ ...extra, ...(where && { country: where }) })}`;
  const page = Math.min(500, Math.max(1, Math.floor(Number(raw.page)) || 1));
  const { items, more } = await findRequests({ category, categories: group ? [...GROUPS[group].categories] : forMe, ...place, page });
  return (
    <div className="column page">
      <div className="page-head">
        <div><h1>Wanted now</h1><p className="quiet">{place.country ? `People looking for help in ${placeName(place)}` : 'People looking for help everywhere'}</p></div>
        <Link className="button button-small" href="/requests/new"><Icon name="plus" size={18} />Post request</Link>
      </div>
      <nav className="chips" aria-label="Filter requests">
        <Link href={link({})} aria-current={!category && !group && !forMe ? 'page' : undefined}>All requests</Link>
        {category && <Link href={link({ category })} aria-current="page">{CATEGORIES[category].name}</Link>}
        {Boolean(person?.trades.length) && <Link href={link({ for: 'me' })} aria-current={forMe ? 'page' : undefined}>Matches what I do</Link>}
        {(Object.keys(GROUPS) as Group[]).map((key) => <Link key={key} href={link({ group: key })} aria-current={group === key ? 'page' : undefined}>{GROUPS[key].name}</Link>)}
      </nav>
      <h2 className="sr">Open requests</h2>
      {items.length ? <RequestList items={items} near={Boolean(place.city)} /> : (
        <div className="empty"><p>No open requests {place.country ? `in ${placeName(place)}` : 'here'} yet.</p>{place.country && <Link className="button button-quiet" href="/requests?country=any">Look everywhere</Link>}</div>
      )}
      <Pager path="/requests" params={{ category, group, country: where, for: forMe ? 'me' : undefined }} page={page} more={more} />
    </div>
  );
}
