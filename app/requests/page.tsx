import type { Metadata } from 'next';
import Link from 'next/link';
import { KindIcon } from '@/components/icons';
import { Pager, RequestList } from '@/components/posts';
import { CountrySelect } from '@/components/place';
import { CATEGORIES, CATEGORY_KEYS, isCategory } from '@/lib/catalog';
import { countryName, isCountry } from '@/lib/places';
import { findRequests, me } from '@/lib/data';

export const metadata: Metadata = { title: 'Requests' };

export default async function Requests({ searchParams }: PageProps<'/requests'>) {
  const raw = await searchParams;
  const person = await me();
  const category = isCategory(raw.category) ? raw.category : undefined;
  const forMe = raw.for === 'me' && person?.trades.length ? person.trades : undefined;
  // Members see their own country first. “Everywhere” is a choice, so it is written in the address.
  const asked = String(raw.country ?? '');
  const country = isCountry(asked) ? asked : asked === 'any' ? undefined : person?.country ?? undefined;
  const where = raw.country === undefined ? undefined : country ?? 'any';
  const link = (extra: Record<string, string>) => `/requests?${new URLSearchParams({ ...extra, ...(where && { country: where }) })}`;
  const page = Math.min(500, Math.max(1, Math.floor(Number(raw.page)) || 1));
  const { items, more } = await findRequests({ category, categories: forMe, country, page });
  return (
    <>
      <section className="band">
        <div className="wrap band-row">
          <div>
            <h1>People are looking for</h1>
            <p>{country ? `Open requests in ${countryName(country)}.` : 'Open requests from every country.'} If you can help, send a message.</p>
          </div>
          <Link className="button" href="/requests/new">Post a request</Link>
        </div>
      </section>
      <div className="wrap page">
      <h2 className="sr">Open requests</h2>
      <nav className="chips" aria-label="Filter requests">
        <Link href={link({})} aria-current={!category && !forMe ? 'page' : undefined}>All</Link>
        {Boolean(person?.trades.length) && <Link href={link({ for: 'me' })} aria-current={forMe ? 'page' : undefined}>Matches what I do</Link>}
        {CATEGORY_KEYS.map((key) => (
          <Link key={key} href={link({ category: key })} aria-current={category === key ? 'page' : undefined}><KindIcon category={key} size={18} />{CATEGORIES[key].name}</Link>
        ))}
      </nav>
      <form className="where" action="/requests">
        {category && <input type="hidden" name="category" value={category} />}
        {forMe && <input type="hidden" name="for" value="me" />}
        <label className="field"><span className="label">Country</span><CountrySelect value={country} any="Everywhere" /></label>
        <button className="button button-quiet">Show</button>
      </form>
      {items.length ? <RequestList items={items} /> : <p className="empty">No open requests here yet.</p>}
      <Pager path="/requests" params={{ category, country: where, for: forMe ? 'me' : undefined }} page={page} more={more} />
      </div>
    </>
  );
}
