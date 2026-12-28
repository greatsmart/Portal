'use client';

import { useState } from 'react';
import { AREAS, CATEGORIES, GROUPS, type Group } from '@/lib/catalog';
import { Icon, KindIcon } from './icons';

const BUDGETS: Record<Group, [number, string][]> = {
  homes: [[500_000, '₦500,000'], [1_500_000, '₦1.5 million'], [5_000_000, '₦5 million'], [50_000_000, '₦50 million'], [200_000_000, '₦200 million']],
  cars: [[30_000, '₦30,000'], [50_000, '₦50,000'], [100_000, '₦100,000'], [200_000, '₦200,000']],
  gadgets: [[50_000, '₦50,000'], [100_000, '₦100,000'], [300_000, '₦300,000'], [600_000, '₦600,000'], [1_500_000, '₦1.5 million']],
  services: [[10_000, '₦10,000'], [25_000, '₦25,000'], [100_000, '₦100,000'], [500_000, '₦500,000']],
};
const PICTURE = { homes: 'homes_rent', cars: 'car_hire', gadgets: 'gadgets', services: 'home_repair' } as const;

export function HeroSearch() {
  const [group, setGroup] = useState<Group>('homes');
  return (
    <form action="/browse" className="finder" role="search">
      <div className="finder-tabs" role="group" aria-label="What are you looking for?">
        {(Object.keys(GROUPS) as Group[]).map((key) => (
          <button key={key} type="button" aria-pressed={group === key} onClick={() => setGroup(key)}><KindIcon category={PICTURE[key]} size={20} />{GROUPS[key].name}</button>
        ))}
      </div>
      <input type="hidden" name="group" value={group} />
      <div className="finder-fields" key={group}>
        <label><span>Area</span><select name="area" defaultValue=""><option value="">All of Port Harcourt</option>{AREAS.map((area) => <option key={area}>{area}</option>)}</select></label>
        {GROUPS[group].categories.length > 1 && (
          <label><span>Kind</span><select name="category" defaultValue=""><option value="">{GROUPS[group].any}</option>{GROUPS[group].categories.map((key) => <option key={key} value={key}>{CATEGORIES[key].name}</option>)}</select></label>
        )}
        <label><span>Budget</span><select name="max" defaultValue=""><option value="">Any budget</option>{BUDGETS[group].map(([n, name]) => <option key={n} value={n}>Up to {name}</option>)}</select></label>
        <button className="button"><Icon name="search" size={19} />Search</button>
      </div>
    </form>
  );
}
