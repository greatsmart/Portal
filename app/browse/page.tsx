import type { Metadata } from 'next';
import Link from 'next/link';
import { AreaSelect, CategorySelect } from '@/components/fields';
import { ListingGrid, Pager } from '@/components/posts';
import { CATEGORIES, isCategory, toAmount } from '@/lib/catalog';
import { findListings, type Filters } from '@/lib/data';

export const metadata: Metadata = { title: 'Browse listings' };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 100) || undefined;
const amount = (value?: string) => { const n = value ? toAmount(value) : null; return n === null || Number.isNaN(n) ? undefined : n; };

export default async function Browse({ searchParams }: PageProps<'/browse'>) {
  const raw = await searchParams;
  const params = { q: one(raw.q), category: one(raw.category), area: one(raw.area), min: one(raw.min), max: one(raw.max), sort: one(raw.sort) };
  const category = isCategory(params.category) ? params.category : undefined;
  const page = Math.min(500, Math.max(1, Math.floor(Number(one(raw.page))) || 1));
  const filters: Filters = {
    q: params.q, category, area: params.area, min: amount(params.min), max: amount(params.max),
    sort: params.sort === 'low' || params.sort === 'high' ? params.sort : 'new', page,
  };
  const { items, more } = await findListings(filters);
  const heading = `${category ? CATEGORIES[category].name : 'All listings'}${params.area ? ` in ${params.area}` : ''}`;

  return (
    <div className="wrap page browse">
      <form className="filters" action="/browse" role="search">
        <label className="field"><span className="label">Search</span><input name="q" type="search" defaultValue={params.q} /></label>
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
      <div>
        <h1>{heading}</h1>
        {items.length ? <ListingGrid items={items} /> : (
          <div className="empty">
            <p>Nothing matches yet. Try fewer words or another area.</p>
            <Link className="button" href="/requests/new">Post a request instead</Link>
          </div>
        )}
        <Pager path="/browse" params={params} page={page} more={more} />
      </div>
    </div>
  );
}
