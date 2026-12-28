'use client';

import { useState } from 'react';
import { saveListing } from '@/app/actions';
import { CONDITIONS, UNITS, hasCondition, isCategory } from '@/lib/catalog';
import type { Listing } from '@/lib/types';
import { AreaSelect, CategorySelect } from './fields';
import { ActionForm, Submit } from './form';
import { PhotoPicker } from './photo-picker';

export function ListingForm({ userId, listing }: { userId: string | null; listing?: Listing }) {
  const [category, setCategory] = useState(listing?.category ?? '');
  const home = category === 'homes_rent' || category === 'homes_sale' || category === 'roommates';
  return (
    <ActionForm action={saveListing} className="stack">
      {listing && <input type="hidden" name="id" value={listing.id} />}
      <label className="field"><span className="label">What are you offering?</span><CategorySelect value={listing?.category} onPick={(value) => setCategory(isCategory(value) ? value : '')} /></label>
      <label className="field">
        <span className="label">Title</span>
        <span className="hint">Say exactly what it is, like “Three-bedroom flat with a fitted kitchen”.</span>
        <input name="title" required minLength={5} maxLength={90} defaultValue={listing?.title} />
      </label>
      <div className="pair">
        <label className="field">
          <span className="label">Price in naira</span>
          <input name="price" inputMode="numeric" placeholder="Leave empty for “Ask for the price”" defaultValue={listing?.price ?? ''} />
        </label>
        <label className="field">
          <span className="label">The price is</span>
          <select name="price_unit" defaultValue={listing?.price_unit ?? 'total'}>
            {Object.entries(UNITS).map(([key, unit]) => <option key={key} value={key}>{unit.name}</option>)}
          </select>
        </label>
      </div>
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
      <label className="field"><span className="label">Area</span><AreaSelect value={listing?.area} /></label>
      <label className="field">
        <span className="label">Description</span>
        <span className="hint">Include any extra fees. Clear listings get better messages.</span>
        <textarea name="description" rows={7} required minLength={20} maxLength={3000} defaultValue={listing?.description} />
      </label>
      <PhotoPicker userId={userId} initial={listing?.photos} hint="Up to 8. The first one is the cover. Listings with real photos stand out in the feed." />
      <Submit>{listing ? 'Save changes' : 'Post listing'}</Submit>
    </ActionForm>
  );
}
