import type { Metadata } from 'next';
import Link from 'next/link';
import { saveSearch } from '@/app/actions';
import { CategorySelect } from '@/components/fields';
import { ActionForm, Submit } from '@/components/form';
import { PlaceFields } from '@/components/place';
import { Sheet } from '@/components/sheet';
import { Icon, KindIcon } from '@/components/icons';
import { Avatar, PersonName } from '@/components/person';
import { ListingGrid, Pager } from '@/components/posts';
import { CATEGORIES, CATEGORY_KEYS, GROUPS, isCategory, isGroup, plural, toAmount } from '@/lib/catalog';
import { navonOn } from '@/lib/navon';
import { findListings, findPeople, me, priceCurrency, type Filters } from '@/lib/data';
import { CURRENCIES, countryName, currencyOf, isCountry, isCurrency } from '@/lib/places';

export const metadata: Metadata = { title: 'Explore' };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 100) || undefined;
const amount = (value?: string) => { const n = value ? toAmount(value) : null; return n === null || Number.isNaN(n) ? undefined : n; };

export default async function Browse({ searchParams }: PageProps<'/browse'>) {
  const raw = await searchParams;
  const person = await me();
  const params = { q: one(raw.q), group: one(raw.group), category: one(raw.category), country: one(raw.country), city: one(raw.city), area: one(raw.area), remote: one(raw.remote), currency: one(raw.currency), min: one(raw.min), max: one(raw.max), sort: one(raw.sort) };
  const category = isCategory(params.category) ? params.category : undefined;
  const group = !category && isGroup(params.group) ? params.group : undefined;
  const page = Math.min(500, Math.max(1, Math.floor(Number(one(raw.page))) || 1));
  const remote = params.remote === '1';
  // Members start in their own country. “Everywhere” is a choice, so it is written in the address.
  const country = remote ? undefined : isCountry(params.country) ? params.country : params.country === undefined && !params.city ? person?.country ?? undefined : undefined;
  const sort = params.sort === 'low' || params.sort === 'high' || params.sort === 'best' ? params.sort : 'new';
  const filters: Filters = {
    q: params.q, categories: category ? [category] : group && [...GROUPS[group].categories], country, city: remote ? undefined : params.city, area: remote ? undefined : params.area, remote,
    currency: isCurrency(params.currency) ? params.currency : undefined, min: amount(params.min), max: amount(params.max),
    sort, page,
  };
  const [{ items, more }, people] = await Promise.all([findListings(filters), params.q && page === 1 ? findPeople(params.q) : []]);
  const filtered = Boolean(params.city || params.area || params.min || params.max || sort !== 'new');
  const currency = priceCurrency(filters);
  const where = remote ? 'online, from anywhere' : [params.area, params.city, country && countryName(country)].filter(Boolean).join(', ');
  const narrow = Boolean(params.q || filters.categories || country);
  const inGroup = isGroup(params.group) && (!category || (GROUPS[params.group].categories as readonly string[]).includes(category)) ? params.group : undefined;
  // Keeps the place when the kind changes.
  const kindLink = (key?: string) => `/browse?${new URLSearchParams(Object.entries({
    group: inGroup, category: key, country: params.country, city: params.city, area: params.area, remote: remote ? '1' : undefined,
  }).filter((e): e is [string, string] => Boolean(e[1])))}`;
  const heading = `${category ? CATEGORIES[category].name : group ? GROUPS[group].name : params.q ? `Results for “${params.q}”` : 'Explore Portal'}${where ? (remote ? ` ${where}` : ` in ${where}`) : ''}`;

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
          <p>Have something to offer? <Link className="on-dark" href="/requests">See what people want</Link></p>
        </div>
      </section>
      <div className="wrap page">
        <nav className="kinds" aria-label="Categories">
          {(inGroup ? GROUPS[inGroup].categories : CATEGORY_KEYS).map((key) => (
            <Link key={key} href={kindLink(category === key ? undefined : key)} aria-current={category === key ? 'page' : undefined}>
              <span className={`kind-icon art-${key}`}><KindIcon category={key} /></span>{CATEGORIES[key].name}
            </Link>
          ))}
        </nav>
        {inGroup && <p className="all-kinds"><Link href="/browse">See all kinds</Link></p>}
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
              <PlaceFields key={`${country}${params.city}`} value={{ country, city: params.city, area: params.area }} any="Everywhere" />
              <label className="tick"><input type="checkbox" name="remote" value="1" defaultChecked={remote} /> <span>Online only, from anywhere</span></label>
              <div className="pair">
                <label className="field"><span className="label">Lowest price</span><input name="min" inputMode="numeric" defaultValue={params.min} /></label>
                <label className="field"><span className="label">Highest price</span><input name="max" inputMode="numeric" defaultValue={params.max} /></label>
              </div>
              <label className="field"><span className="label">Prices in</span>
                <select name="currency" defaultValue={currency ?? currencyOf(country) ?? 'NGN'}>{CURRENCIES.map((code) => <option key={code}>{code}</option>)}</select></label>
              <label className="field">
                <span className="label">Order</span>
                <select name="sort" defaultValue={filters.sort}>
                  <option value="new">Newest first</option><option value="best">Best sellers first</option><option value="low">Lowest price first</option><option value="high">Highest price first</option>
                </select>
              </label>
              <button className="button">Show results</button>
              <Link href="/browse?country=any">Clear all</Link>
            </form>
          </details>
          <div>
            <h2 className="sr">Results</h2>
            <div className="results-bar">
              <p className="quiet">{currency ? `Only showing prices in ${currency}. ` : ''}{country && !remote ? 'Online services from other countries are included.' : ''}</p>
              {narrow && (person ? (
                <Sheet className="button button-quiet button-small" title="Save this search" button={<><Icon name="bell" size={18} />Save this search</>}>
                  <ActionForm action={saveSearch} className="stack">
                    <p>We will tell you under Activity when somebody posts a match. You can also <Link href="/account/searches">get them by email</Link>.</p>
                    {Object.entries({ q: params.q, country, city: params.city, area: params.area, currency, min: params.min, max: params.max }).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
                    {filters.categories?.map((key) => <input key={key} type="hidden" name="categories" value={key} />)}
                    <p><strong>{heading}</strong>{currency && (params.min || params.max) && <>, {[params.min && `from ${params.min}`, params.max && `up to ${params.max}`].filter(Boolean).join(' ')} {currency}</>}</p>
                    <Submit>Save search</Submit>
                  </ActionForm>
                </Sheet>
              ) : <Link className="button button-quiet button-small" href="/join">Join to save this search</Link>)}
            </div>
            {items.length ? <ListingGrid items={items} near={Boolean(country)} morph /> : (
              <div className="empty">
                <p>{where && !remote ? `Nothing here ${params.city ? `in ${params.city}` : `in ${country ? countryName(country) : where}`} yet. ` : 'No listings match yet. '}Save this search and we will tell you when something is posted, or look further away.</p>
                <p className="empty-do">
                  <Link className="button" href={`/browse?${new URLSearchParams({ country: 'any', ...(category && { category }), ...(params.q && { q: params.q }) })}`}>Look everywhere</Link>
                  <Link className="button button-quiet" href="/requests/new">Post a request</Link>
                  <Link className="button button-quiet" href="/browse?remote=1">See online services</Link>
                </p>
              </div>
            )}
            <Pager path="/browse" params={params} page={page} more={more} />
          </div>
        </div>
      </div>
    </>
  );
}
