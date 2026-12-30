'use client';

import { useId, useState } from 'react';
import { CATEGORIES, GROUPS, type Group } from '@/lib/catalog';
import { CITIES, currencyOf } from '@/lib/places';
import { Icon, KindIcon } from './icons';
import { CountrySelect } from './place';

const PICTURE = { homes: 'homes_rent', cars: 'car_hire', gadgets: 'gadgets', services: 'home_repair' } as const;

export function HeroSearch({ country: from, city }: { country?: string | null; city?: string }) {
  const [group, setGroup] = useState<Group>('homes');
  const [country, setCountry] = useState(from ?? 'any');
  const id = useId();
  const currency = currencyOf(country);
  return (
    <form action="/browse" className="finder" role="search">
      <div className="finder-tabs" role="group" aria-label="What are you looking for?">
        {(Object.keys(GROUPS) as Group[]).map((key) => (
          <button key={key} type="button" aria-pressed={group === key} onClick={() => setGroup(key)}><KindIcon category={PICTURE[key]} size={20} />{GROUPS[key].name}</button>
        ))}
      </div>
      <input type="hidden" name="group" value={group} />
      <div className="finder-fields">
        <label><span>Country</span><CountrySelect value={from} any="Everywhere" onPick={setCountry} /></label>
        <label><span>City</span><input name="city" defaultValue={city} placeholder="Any city" list={id} autoComplete="off" maxLength={60} /></label>
        <datalist id={id}>{(CITIES[country] ?? []).map((name) => <option key={name} value={name} />)}</datalist>
        {GROUPS[group].categories.length > 1 && (
          <label key={group}><span>Kind</span><select name="category" defaultValue=""><option value="">{GROUPS[group].any}</option>{GROUPS[group].categories.map((key) => <option key={key} value={key}>{CATEGORIES[key].name}</option>)}</select></label>
        )}
        {currency && <label><span>Up to ({currency})</span><input name="max" inputMode="numeric" placeholder="Any price" /></label>}
        <button className="button"><Icon name="search" size={19} />Search</button>
      </div>
    </form>
  );
}
