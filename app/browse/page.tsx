import type { Metadata } from 'next';
import Link from 'next/link';
import { AreaSelect, CategorySelect } from '@/components/fields';
import { Icon, KindIcon } from '@/components/icons';
import { Avatar, PersonName } from '@/components/person';
import { ListingGrid, Pager } from '@/components/posts';
import { CATEGORIES, CATEGORY_KEYS, GROUPS, isCategory, isGroup, plural, toAmount } from '@/lib/catalog';
import { navonOn } from '@/lib/navon';
import { findListings, findPeople, type Filters } from '@/lib/data';

export const metadata: Metadata = { title: 'Explore' };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 100) || undefined;
const amount = (value?: string) => { const n = value ? toAmount(value) : null; return n === null || Number.isNaN(n) ? undefined : n; };

export default async function Browse({ searchParams }: PageProps<'/browse'>) {
  const raw = await searchParams;
  const params = { q: one(raw.q), group: one(raw.group), category: one(raw.category), area: one(raw.area), min: one(raw.min), max: one(raw.max), sort: one(raw.sort) };
  const category = isCategory(params.category) ? params.category : undefined;
  const group = !category && isGroup(params.group) ? params.group : undefined;
  const page = Math.min(500, Math.max(1, Math.floor(Number(one(raw.page))) || 1));
  const filters: Filters = {
    q: params.q, categories: category ? [category] : group && [...GROUPS[group].categories], area: params.area, min: amount(params.min), max: amount(params.max),
    sort: params.sort === 'low' || params.sort === 'high' ? params.sort : 'new', page,
  };
  const [{ items, more }, people] = await Promise.all([findListings(filters), params.q && page === 1 ? findPeople(params.q) : []]);
  const filtered = Boolean(params.area || params.min || params.max || filters.sort !== 'new');
  const heading = `${category ? CATEGORIES[category].name : group ? GROUPS[group].name : params.q ? `Results for “${params.q}”` : 'Explore Port Harcourt'}${params.area ? ` in ${params.area}` : ''}`;

  return (
    <>
      <section className="band">
        <div className="wrap">
          <h1>{heading}</h1>
          <form className="searchbar" action="/browse" role="search">
            <Icon name="search" />
            <input name="q" type="search" defaultValue={params.q} placeholder="Search homes, cars, gadgets or people" aria-label="Search" />
            {category && <input type="hidden" name="category" value={category} />}
            <button className="button">Search</button>
          </form>
          {navonOn() && <p>Not sure what to type? <Link className="on-dark" href="/navon">Ask Navon</Link></p>}
        </div>
      </section>
      <div className="wrap page">
        <nav className="kinds" aria-label="Categories">
          {CATEGORY_KEYS.map((key) => (
            <Link key={key} href={category === key ? '/browse' : `/browse?category=${key}`} aria-current={category === key ? 'page' : undefined}>
              <span className={`kind-icon art-${key}`}><KindIcon category={key} /></span>{CATEGORIES[key].name}
            </Link>
          ))}
        </nav>
        {people.length > 0 && (
          <section className="people">
            <h2>People</h2>
            <ul>{people.map((p) => <li key={p.id}><Link href={`/u/${p.handle}`}><Avatar person={p} size="l" /><PersonName person={p} /><span className="quiet">{plural(p.followers, 'follower')}</span></Link></li>)}</ul>
          </section>
        )}
        <div className="browse">
          <details className="filters-box" open={filtered}>
            <summary>Filters</summary>
            <form className="filters" action="/browse">
              {params.q && <input type="hidden" name="q" value={params.q} />}
              {group && <input type="hidden" name="group" value={group} />}
              <label className="field"><span className="label">Kind</span><CategorySelect any="Everything" value={category} /></label>
              <label className="field"><span className="label">Area</span><AreaSelect any="All areas" value={params.area} /></label>
              <div className="pair">
                <label className="field"><span className="label">Lowest price</span><input name="min" inputMode="numeric" defaultValue={params.min} /></label>
                <label className="field"><span className="label">Highest price</span><input name="max" inputMode="numeric" defaultValue={params.max} /></label>
              </div>
              <label className="field">
                <span className="label">Order</span>
                <select name="sort" defaultValue={filters.sort}>
                  <option value="new">Newest first</option><option value="low">Lowest price first</option><option value="high">Highest price first</option>
                </select>
              </label>
              <button className="button">Show results</button>
              <Link href="/browse">Clear all</Link>
            </form>
          </details>
          <div>
            {items.length ? <ListingGrid items={items} /> : (
              <div className="empty">
                <p>No listings match yet. Try fewer words or another area.</p>
                <Link className="button" href="/requests/new">Post a request instead</Link>
              </div>
            )}
            <Pager path="/browse" params={params} page={page} more={more} />
          </div>
        </div>
      </div>
    </>
  );
}
