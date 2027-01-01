'use client';

import { useState } from 'react';
import { UNITS, type PriceUnit } from '@/lib/catalog';
import { money } from '@/lib/places';
import { Odometer } from './odometer';

/** Works out each person's part when friends share a place. */
export function SplitRent({ price, unit, currency }: { price: number; unit: PriceUnit; currency: string }) {
  const [people, setPeople] = useState(2);
  return (
    <section className="split" aria-label="Split the rent">
      <div>
        <h2>Split it with your people</h2>
        <p aria-live="polite"><strong><Odometer>{money(Math.ceil(price / people), currency)}</Odometer></strong> each{UNITS[unit].after}</p>
      </div>
      <div className="split-count">
        <button type="button" className="round" disabled={people <= 2} onClick={() => setPeople(people - 1)}><span aria-hidden="true">−</span><span className="sr">One person fewer</span></button>
        <span>{people} people</span>
        <button type="button" className="round" disabled={people >= 8} onClick={() => setPeople(people + 1)}><span aria-hidden="true">+</span><span className="sr">One person more</span></button>
      </div>
      <p className="hint">Rent only. Ask the seller how many people may live there, and about agency and agreement fees.</p>
    </section>
  );
}
