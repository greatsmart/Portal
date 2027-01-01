import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { me } from './data';
import type { Place } from './types';
import { PLACE, readPlace } from './where';

/** The place this person chose, or where they live. Guests who haven't chosen start in the launch city. */
export const myPlace = cache(async (): Promise<Place> => {
  const chosen = (await cookies()).get(PLACE)?.value;
  if (chosen !== undefined) return readPlace(chosen);
  const person = await me();
  if (!person) return { country: 'NG', city: 'Port Harcourt' };
  return person.country ? { country: person.country, city: person.city || undefined } : {};
});
