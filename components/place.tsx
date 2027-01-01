'use client';

import { useId, useState } from 'react';
import { AREAS } from '@/lib/catalog';
import { MoneyInput } from './money-input';
import { CITIES, COUNTRIES, CURRENCIES, cityKey, countryName, currencyOf } from '@/lib/places';

type Value = { country?: string | null; city?: string; area?: string; currency?: string };

export function CountrySelect({ value, any, onPick, name = 'country' }: { value?: string | null; any?: string; onPick?: (code: string) => void; name?: string }) {
  return (
    <select name={name} defaultValue={value ?? (any ? 'any' : '')} required={!any} autoComplete="country" onChange={onPick && ((event) => onPick(event.target.value))}>
      {any ? <option value="any">{any}</option> : <option value="" disabled>Choose a country</option>}
      {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
    </select>
  );
}
export function CurrencySelect({ value }: { value?: string }) {
  return (
    <select name="currency" defaultValue={value ?? ''} required>
      <option value="" disabled>Choose</option>
      {CURRENCIES.map((code) => <option key={code}>{code}</option>)}
    </select>
  );
}

/** Country, city and area. The city and area are typed, with suggestions where we have them. */
export function PlaceFields({ value = {}, any, onCountry }: { value?: Value; any?: string; onCountry?: (code: string) => void }) {
  const [country, setCountry] = useState(value.country ?? '');
  const [city, setCity] = useState(value.city ?? '');
  const id = useId();
  const portHarcourt = country === 'NG' && cityKey(city) === 'port harcourt';
  return (
    <>
      <div className="pair">
        <label className="field"><span className="label">Country</span><CountrySelect value={value.country} any={any} onPick={(code) => { setCountry(code); onCountry?.(code); }} /></label>
        <label className="field"><span className="label">City or town</span>
          <input name="city" required={!any} minLength={2} maxLength={60} list={`${id}-city`} autoComplete="off" value={city} onChange={(event) => setCity(event.target.value)} /></label>
      </div>
      <label className="field"><span className="label">Area</span>
        <input name="area" maxLength={60} list={`${id}-area`} autoComplete="off" defaultValue={value.area} placeholder={any ? 'Any area' : 'The part of the city, if it helps'} /></label>
      <datalist id={`${id}-city`}>{(CITIES[country] ?? []).map((name) => <option key={name} value={name} />)}</datalist>
      <datalist id={`${id}-area`}>{portHarcourt && AREAS.map((name) => <option key={name} value={name} />)}</datalist>
    </>
  );
}

/** Place and price together: choosing a country also chooses its currency, which can still be changed. */
export function PlaceAndPrice({ value = {}, price, label, hint, name = 'price', unit }: {
  value?: Value; price?: number | null; label: string; hint: string; name?: string; unit?: React.ReactNode;
}) {
  const [currency, setCurrency] = useState(value.currency ?? currencyOf(value.country));
  return (
    <>
      <PlaceFields value={value} onCountry={(code) => setCurrency(currencyOf(code))} />
      <div className="pair pair-price">
        <label className="field"><span className="label">{label}</span><MoneyInput name={name} placeholder={hint} value={price} /></label>
        <label className="field"><span className="label">Currency</span><CurrencySelect key={currency} value={currency} /></label>
        {unit}
      </div>
    </>
  );
}
