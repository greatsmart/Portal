'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useId, useState, useTransition, type FormEvent } from 'react';
import { choosePlace } from '@/app/actions';
import { AREAS, CATEGORIES, GROUPS, isCategory, isGroup } from '@/lib/catalog';
import { CITIES, CURRENCIES, cityKey, currencyOf, money, placeName } from '@/lib/places';
import type { Place } from '@/lib/types';
import { CategorySelect } from './fields';
import { Icon } from './icons';
import { MoneyInput } from './money-input';
import { CountrySelect } from './place';
import { Sheet } from './sheet';

const POPULAR = ['New GRA', 'Woji', 'Choba', 'Rumuokwuta', 'Trans-Amadi', 'Elelenwo', 'Diobu', 'Eliozu', 'Old GRA'];
const HOME: Place = { country: 'NG', city: 'Port Harcourt' };
const inPortHarcourt = (place: Place) => place.country === 'NG' && cityKey(place.city ?? '') === 'port harcourt';
/** Opens the quick menu, which is where every search starts. */
export const openQuick = (words = '') => dispatchEvent(new CustomEvent('portal:quick', { detail: words }));

/** “Port Harcourt ▾”: where the feed, Explore and Wanted now look. */
export function PlacePill({ place }: { place: Place }) {
  return (
    <Sheet className="pill" title="Where are you looking?" button={<><Icon name="pin" size={18} /><span className="sr">Looking in </span><span className="pill-name">{placeName(place)}</span><Icon name="down" size={14} /></>}>
      <PlaceChoices place={place} />
    </Sheet>
  );
}

function PlaceChoices({ place }: { place: Place }) {
  const router = useRouter();
  const here = usePathname();
  const [busy, start] = useTransition();
  const [country, setCountry] = useState(place.country ?? 'NG');
  const id = useId();
  const home = inPortHarcourt(place);

  function pick(next: Place, event: { currentTarget: Element }) {
    const panel = event.currentTarget.closest('dialog');
    start(async () => {
      const form = new FormData();
      Object.entries(next).forEach(([name, value]) => value && form.set(name, value));
      await choosePlace(form);
      // A place written in the address would win over the one just chosen, so take it out.
      const params = new URLSearchParams(location.search);
      if (here === '/browse' || here === '/requests') {
        for (const name of ['country', 'city', 'area', 'remote', 'page']) params.delete(name);
        router.replace(`${here}?${params}`);
      }
      panel?.close();
    });
  }
  const area = (name: string) => <button key={name} type="button" aria-pressed={home && place.area === name} onClick={(event) => pick({ ...HOME, area: name }, event)}>{name}</button>;
  return (
    <div className="stack places" aria-busy={busy}>
      <button type="button" className="everywhere" aria-pressed={!place.country} onClick={(event) => pick({}, event)}>
        <Icon name="globe" /><span><strong>Everywhere and online</strong><span>Every city and country</span></span><i aria-hidden="true" />
      </button>
      <div>
        <h3>Port Harcourt</h3>
        <div className="picks-row">
          <button type="button" aria-pressed={home && !place.area} onClick={(event) => pick(HOME, event)}>All of Port Harcourt</button>
          {POPULAR.map(area)}
        </div>
      </div>
      <details open={home && place.area !== undefined && !POPULAR.includes(place.area)}>
        <summary>More parts of Port Harcourt</summary>
        <div className="picks-row">{AREAS.filter((name) => !POPULAR.includes(name)).map(area)}</div>
      </details>
      <details open={Boolean(place.country) && !home}>
        <summary>Another city or country</summary>
        <form className="stack" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          pick({ country: String(data.get('country')), city: String(data.get('city')) }, event);
        }}>
          <label className="field"><span className="label">Country</span><CountrySelect value={country} onPick={setCountry} /></label>
          <label className="field"><span className="label">City or town</span><input name="city" maxLength={60} placeholder="The whole country" list={id} autoComplete="off" defaultValue={home ? '' : place.city} /></label>
          <datalist id={id}>{(CITIES[country] ?? []).map((name) => <option key={name} value={name} />)}</datalist>
          <button className="button">Look here</button>
        </form>
      </details>
    </div>
  );
}

/** One bar for everything: tap it to search or to ask Navon, or open the filters on its right. */
export function SearchBar({ navon, place }: { navon: boolean; place: Place }) {
  const here = usePathname();
  const words = useSearchParams().get('q');
  const now = here === '/browse' ? words ?? '' : '';
  return (
    <div className="bar" role="search">
      <button type="button" className="bar-open" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" onClick={() => openQuick(now)}>
        <span className="bar-icon"><Icon name="search" />{navon && <Icon name="spark" size={13} fill />}</span>
        <span className="bar-words" data-typed={now ? true : undefined}>{now || (navon ? 'Search or ask Navon: “2-bed in Woji under 1.5m”' : 'Search homes, cars, gadgets or people')}</span>
      </button>
      <FilterSheet place={place} className="bar-filter" />
    </div>
  );
}

const FILTERS = ['category', 'country', 'city', 'area', 'remote', 'currency', 'min', 'max', 'checked', 'sort'];
const BUDGETS = [50_000, 300_000, 1_500_000];

/** Price, place, checked sellers and order. It opens with whatever is in use now. */
export function FilterSheet({ place, className, word = false }: { place: Place; className: string; word?: boolean }) {
  const here = usePathname();
  const params = useSearchParams();
  const on = here === '/browse' ? ['area', 'min', 'max', 'checked', 'remote', 'sort'].filter((name) => params.get(name) && params.get(name) !== 'new').length : 0;
  return (
    <Sheet className={className} title="Filters" button={<><Icon name="sliders" size={word ? 18 : 21} />{word ? 'Filters' : <span className="sr">Filters</span>}{on > 0 && <span className="filter-count">{on}<span className="sr"> in use</span></span>}</>}>
      <Filters place={place} params={here === '/browse' ? new URLSearchParams(params) : new URLSearchParams()} />
    </Sheet>
  );
}

function Filters({ place, params }: { place: Place; params: URLSearchParams }) {
  const router = useRouter();
  const id = useId();
  const get = (name: string) => params.get(name) ?? undefined;
  const asked = get('country') !== undefined || get('city') !== undefined;
  const [country, setCountry] = useState((asked ? get('country') : place.country) ?? 'any');
  const [city, setCity] = useState((asked ? get('city') : place.city) ?? '');
  const [max, setMax] = useState(get('max') ?? '');
  const [fresh, setFresh] = useState(0);
  const currency = get('currency') ?? currencyOf(country) ?? 'NGN';
  const category = isCategory(get('category')) ? get('category') as keyof typeof CATEGORIES : undefined;
  const group = get('group');

  function go(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [name, value] of new FormData(event.currentTarget)) if (String(value).trim()) next.set(name, String(value));
    // The order “Newest first” and the usual currency say nothing new, so they stay out of the address.
    if (next.get('sort') === 'new') next.delete('sort');
    if (!next.has('min') && !next.has('max') && !/low|high/.test(next.get('sort') ?? '')) next.delete('currency');
    router.push(`/browse?${next}`);
  }
  return (
    <form className="stack" action="/browse" data-go onSubmit={go}>
      {get('q') && <input type="hidden" name="q" value={get('q')} />}
      {isGroup(group) && <input type="hidden" name="group" value={group} />}
      <label className="field"><span className="label">Kind</span><CategorySelect any={isGroup(group) ? `All ${GROUPS[group].name.toLowerCase()}` : 'Everything'} value={category} /></label>
      <fieldset>
        <legend className="label">Price ({currency})</legend>
        {currency === 'NGN' && (
          <div className="picks-row">
            {BUDGETS.map((n) => <button key={n} type="button" aria-pressed={max.replace(/\D/g, '') === String(n)} onClick={() => { setMax(max.replace(/\D/g, '') === String(n) ? '' : String(n)); setFresh(fresh + 1); }}>Under {money(n, 'NGN').replace(/,000$/, 'k').replace('1,500k', '1.5m')}</button>)}
          </div>
        )}
        <div className="pair">
          <label className="field"><span className="hint">From</span><MoneyInput name="min" value={get('min')} placeholder="Any" /></label>
          <label className="field" onInput={(event) => setMax((event.target as HTMLInputElement).value)}><span className="hint">Up to</span><MoneyInput key={fresh} name="max" value={max} placeholder="Any" /></label>
        </div>
      </fieldset>
      <label className="field"><span className="label">Neighbourhood</span>
        <input name="area" maxLength={60} list={`${id}-area`} autoComplete="off" defaultValue={asked || get('area') ? get('area') : place.area} placeholder={city ? `Any part of ${city}` : 'Any area'} /></label>
      <datalist id={`${id}-area`}>{inPortHarcourt({ country, city }) && AREAS.map((name) => <option key={name} value={name} />)}</datalist>
      <details>
        <summary>City and country: {city || (country === 'any' ? 'everywhere' : placeName({ country }))}</summary>
        <div className="pair">
          <label className="field"><span className="hint">City or town</span><input name="city" maxLength={60} list={`${id}-city`} autoComplete="off" value={city} placeholder="Any city" onChange={(event) => setCity(event.target.value)} /></label>
          <label className="field"><span className="hint">Country</span><CountrySelect value={country} any="Everywhere" onPick={setCountry} /></label>
        </div>
        <datalist id={`${id}-city`}>{(CITIES[country] ?? []).map((name) => <option key={name} value={name} />)}</datalist>
        <label className="field"><span className="hint">Prices in</span><select key={currency} name="currency" defaultValue={currency}>{CURRENCIES.map((code) => <option key={code}>{code}</option>)}</select></label>
      </details>
      <label className="tick"><input type="checkbox" name="checked" value="1" defaultChecked={get('checked') === '1'} /> <span>Checked sellers only</span></label>
      <label className="tick"><input type="checkbox" name="remote" value="1" defaultChecked={get('remote') === '1'} /> <span>Online only, from anywhere</span></label>
      <label className="field"><span className="label">Sort by</span>
        <select name="sort" defaultValue={get('sort') ?? 'new'}>
          <option value="new">Newest first</option><option value="best">Best sellers first</option><option value="low">Lowest price first</option><option value="high">Highest price first</option>
        </select></label>
      <div className="sheet-end">
        <button type="button" className="button button-quiet" onClick={(event) => { event.currentTarget.closest('dialog')?.close(); const left = new URLSearchParams(params); FILTERS.forEach((name) => left.delete(name)); router.push(`/browse?${left}`); }}>Clear</button>
        <button className="button">Show results</button>
      </div>
    </form>
  );
}
