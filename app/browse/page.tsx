import type { Metadata } from 'next';
import Link from 'next/link';
import { saveSearch } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { Sheet } from '@/components/sheet';
import { Icon, KindArt } from '@/components/icons';
import { Avatar, PersonName } from '@/components/person';
import { ListingGrid, Pager } from '@/components/posts';
import { FilterSheet, SearchBar } from '@/components/topbar';
import { CATEGORIES, CATEGORY_KEYS, GROUPS, isCategory, isGroup, plural, toAmount, type Group } from '@/lib/catalog';
import { EXPLORE } from '@/lib/menu';
import { myPlace } from '@/lib/my-place';
import { navonOn } from '@/lib/navon';
import { findListings, findPeople, me, priceCurrency, type Filters } from '@/lib/data';
import { countryName, isCountry, isCurrency, money } from '@/lib/places';

export const metadata: Metadata = { title: 'Explore' };

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim().slice(0, 100) || undefined;
const amount = (value?: string) => { const n = value ? toAmount(value) : null; return n === null || Number.isNaN(n) ? undefined : n; };

export default async function Browse({ searchParams }: PageProps<'/browse'>) {
  const raw = await searchParams;
  const [person, mine] = await Promise.all([me(), myPlace()]);
  const params = { q: one(raw.q), group: one(raw.group), category: one(raw.category), country: one(raw.country), city: one(raw.city), area: one(raw.area), remote: one(raw.remote), checked: one(raw.checked), currency: one(raw.currency), min: one(raw.min), max: one(raw.max), sort: one(raw.sort) };
  const category = isCategory(params.category) ? params.category : undefined;
  const group = !category && isGroup(params.group) ? params.group : undefined;
  const page = Math.min(500, Math.max(1, Math.floor(Number(one(raw.page))) || 1));
  const remote = params.remote === '1';
  // Without a place in the address, look where the top of the page says. “Everywhere” is a choice, so it is written in the address.
  const asked = params.country !== undefined || params.city !== undefined;
  const country = remote ? undefined : asked ? (isCountry(params.country) ? params.country : undefined) : mine.country;
  const city = remote ? undefined : asked ? params.city : mine.city;
  const area = remote ? undefined : params.area ?? (asked ? undefined : mine.area);
  const checked = params.checked === '1';
  const sort = params.sort === 'low' || params.sort === 'high' || params.sort === 'best' ? params.sort : 'new';
  const filters: Filters = {
    q: params.q, categories: category ? [category] : group && [...GROUPS[group].categories], country, city, area, remote, checked,
    currency: isCurrency(params.currency) ? params.currency : undefined, min: amount(params.min), max: amount(params.max),
    sort, page,
  };
  const [{ items, more }, people] = await Promise.all([findListings(filters), params.q && page === 1 ? findPeople(params.q) : []]);
  const currency = priceCurrency(filters);
  const where = remote ? 'online, from anywhere' : [area, city, country && !city && countryName(country)].filter(Boolean).join(', ');
  const narrow = Boolean(params.q || filters.categories || country);
  const groupLink = (key?: Group) => `/browse?${new URLSearchParams(Object.entries({ group: key, country: params.country, city: params.city, area: params.area }).filter((e): e is [string, string] => Boolean(e[1])))}`;
  const inGroup = isGroup(params.group) && (!category || (GROUPS[params.group].categories as readonly string[]).includes(category)) ? params.group : undefined;
  // Keeps the place when the kind changes.
  const kindLink = (key?: string) => `/browse?${new URLSearchParams(Object.entries({
    group: inGroup, category: key, country: params.country, city: params.city, area: params.area, remote: remote ? '1' : undefined,
  }).filter((e): e is [string, string] => Boolean(e[1])))}`;
  // What is switched on, each with a way to switch it off.
  const without = (...names: string[]) => `/browse?${new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1]) && !names.includes(e[0])))}`;
  const price = (value: string) => money(amount(value) ?? 0, currency ?? 'NGN');
  const used = [
    params.q && !params.category && [`“${params.q}”`, without('q')], checked && ['Checked sellers only', without('checked')], remote && ['Online only', without('remote')],
    amount(params.min) && [`From ${price(params.min!)}`, without('min')], amount(params.max) && [`Up to ${price(params.max!)}`, without('max')],
  ].filter((e): e is [string, string] => Boolean(e));
  const fresh = !category && !group && !params.q && !used.length && page === 1;
  const heading = `${category ? CATEGORIES[category].name : group ? GROUPS[group].name : params.q ? `Results for “${params.q}”` : 'Explore Portal'}${where ? (remote ? ` ${where}` : ` in ${where}`) : ''}`;

  return (
      <div className="wrap page">
        <div className="phone-search"><SearchBar navon={navonOn()} place={mine} /></div>
        <nav className="chips" aria-label="Main kinds">
          <Link href={groupLink()} aria-current={!category && !group ? 'page' : undefined}>All</Link>
          {(Object.keys(GROUPS) as Group[]).map((key) => <Link key={key} href={groupLink(key)} aria-current={group === key || inGroup === key ? 'page' : undefined}>{GROUPS[key].name}</Link>)}
          <Link href="/campus">Campus</Link>
        </nav>
        <h1>{heading}</h1>
        {fresh ? (
          <nav className="kinds kinds-all" aria-label="Everything on Portal">
            {[...EXPLORE.flatMap((g) => g.items.filter((item) => item.kind && item.kind !== 'everything')), { href: '/live', name: 'Live', icon: 'live' as const, kind: undefined }].map((item) => (
              <Link key={item.href} href={item.href}><span className="kind-icon">{item.kind ? <KindArt kind={item.kind} /> : <Icon name={item.icon!} size={28} />}</span>{item.name}</Link>
            ))}
          </nav>
        ) : (
          <nav className="kind-row" aria-label="Kinds">
            {(inGroup ? GROUPS[inGroup].categories : CATEGORY_KEYS).map((key) => (
              <Link key={key} href={kindLink(category === key ? undefined : key)} aria-current={category === key ? 'page' : undefined}><span className="kind-icon"><KindArt kind={key} /></span>{CATEGORIES[key].name}</Link>
            ))}
          </nav>
        )}
        {people.length > 0 && (
          <section className="people">
            <h2>People</h2>
            <ul>{people.map((p) => <li key={p.id}><Link href={`/u/${p.handle}`}><Avatar person={p} size="l" /><PersonName person={p} /><span className="quiet">{plural(p.followers, 'follower')}</span></Link></li>)}</ul>
          </section>
        )}
        <section className="results">
            <h2 className="sr">Results</h2>
            <div className="results-bar">
              <FilterSheet place={mine} className="button button-quiet button-small" word />
              {used.map(([name, href]) => <Link key={name} className="used" href={href}>{name}<Icon name="close" size={15} /><span className="sr">, remove</span></Link>)}
              <p className="quiet">{currency ? `Only showing prices in ${currency}. ` : ''}{country && !remote ? 'Online services from other countries are included.' : ''}</p>
              {narrow && (person ? (
                <Sheet className="button button-quiet button-small" title="Save this search" button={<><Icon name="bell" size={18} />Save this search</>}>
                  <ActionForm action={saveSearch} className="stack">
                    <p>We will tell you under Activity when somebody posts a match. You can also <Link href="/account/searches">get them by email</Link>.</p>
                    {Object.entries({ q: params.q, country, city, area, currency, min: params.min, max: params.max }).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
                    {filters.categories?.map((key) => <input key={key} type="hidden" name="categories" value={key} />)}
                    {checked && <p>A saved search looks at every seller, not only checked ones.</p>}
                    <p><strong>{heading}</strong>{currency && (params.min || params.max) && <>, {[params.min && `from ${params.min}`, params.max && `up to ${params.max}`].filter(Boolean).join(' ')} {currency}</>}</p>
                    <Submit>Save search</Submit>
                  </ActionForm>
                </Sheet>
              ) : <Link className="button button-quiet button-small" href="/join">Join to save this search</Link>)}
            </div>
            {items.length ? <ListingGrid items={items} near={Boolean(country)} morph /> : (
              <div className="empty">
                <p>{where && !remote ? `Nothing here in ${where} yet. ` : 'No listings match yet. '}Save this search and we will tell you when something is posted, or look further away.</p>
                <p className="empty-do">
                  <Link className="button" href={`/browse?${new URLSearchParams({ country: 'any', ...(category && { category }), ...(params.q && { q: params.q }) })}`}>Look everywhere</Link>
                  <Link className="button button-quiet" href="/requests/new">Post a request</Link>
                  <Link className="button button-quiet" href="/browse?remote=1">See online services</Link>
                </p>
              </div>
            )}
            <Pager path="/browse" params={params} page={page} more={more} />
        </section>
      </div>
  );
}
