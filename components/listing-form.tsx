'use client';

import { useState } from 'react';
import { saveListing } from '@/app/actions';
import { CATEGORIES, CONDITIONS, canBeRemote, UNITS, hasCondition, isCategory } from '@/lib/catalog';
import type { Listing } from '@/lib/types';
import { CategorySelect } from './fields';
import { ActionForm, Submit } from './form';
import { PlaceAndPrice } from './place';
import { PhotoPicker } from './photo-picker';

export function ListingForm({ userId, listing, home: from }: { userId: string | null; listing?: Listing; home?: { country: string | null; city: string; area: string } }) {
  const [category, setCategory] = useState(listing?.category ?? '');
  const home = category === 'homes_rent' || category === 'homes_sale' || category === 'roommates';
  return (
    <ActionForm action={saveListing} className="stack" draft={listing ? `edit-${listing.id}` : 'sell'}>
      {listing && <input type="hidden" name="id" value={listing.id} />}
      <label className="field"><span className="label">What are you offering?</span><CategorySelect value={listing?.category} onPick={(value) => setCategory(isCategory(value) ? value : '')} /></label>
      <label className="field">
        <span className="label">Title</span>
        <span className="hint">Say exactly what it is, like “Three-bedroom flat with a fitted kitchen”.</span>
        <input name="title" required minLength={5} maxLength={90} defaultValue={listing?.title} />
      </label>
      <PlaceAndPrice value={listing ?? from} price={listing?.price} label="Price" hint="Empty: ask for the price" unit={(
        <label className="field">
          <span className="label">The price is</span>
          <select key={category} name="price_unit" defaultValue={listing?.price_unit ?? (isCategory(category) ? CATEGORIES[category].unit : 'total')}>
            {Object.entries(UNITS).map(([key, unit]) => <option key={key} value={key}>{unit.name}</option>)}
          </select>
        </label>
      )} />
      {canBeRemote(category) && (
        <label className="tick"><input type="checkbox" name="remote" defaultChecked={listing?.remote} /> <span>I can do this online for people anywhere. It will show to buyers in every country.</span></label>
      )}
      {home && (
        <div className="pair">
          <label className="field"><span className="label">Bedrooms</span><input name="beds" inputMode="numeric" maxLength={2} defaultValue={listing?.beds ?? ''} /></label>
          <label className="field"><span className="label">Bathrooms</span><input name="baths" inputMode="numeric" maxLength={2} defaultValue={listing?.baths ?? ''} /></label>
        </div>
      )}
      {category === 'car_hire' && <label className="field"><span className="label">Seats</span><input name="seats" inputMode="numeric" maxLength={2} defaultValue={listing?.seats ?? ''} /></label>}
      {hasCondition(category) && (
        <label className="field">
          <span className="label">Condition</span>
          <select name="condition" defaultValue={listing?.condition ?? ''}>
            <option value="">It’s a service, or not sure</option>
            {Object.entries(CONDITIONS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select>
        </label>
      )}
      <label className="field">
        <span className="label">Description</span>
        <span className="hint">Include any extra fees. Clear listings get better messages.</span>
        <textarea name="description" rows={7} required minLength={20} maxLength={3000} defaultValue={listing?.description} />
      </label>
      <PhotoPicker userId={userId} initial={listing?.photos} hint="Up to 8. The first one is the cover. Listings with real photos stand out in the feed." />
      {listing ? <Submit>Save changes</Submit> : <Submit win="Put it out there">Post listing</Submit>}
    </ActionForm>
  );
}
