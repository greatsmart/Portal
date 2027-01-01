import { isGroup } from './catalog.ts';
import { isCountry, toPlace } from './places.ts';
import type { FeedKind, Place } from './types';

/** Where somebody is looking: a part of a city, a city, a country, or everywhere. Kept in a cookie once they choose. */
export const PLACE = 'portal_place';
export const isFeedKind = (value: unknown): value is FeedKind => value === 'campus' || isGroup(value);

/** Reads a place that came from outside. A city needs its country, and an area needs its city. Undefined means everywhere. */
export function toPlaceChoice(raw: unknown): Place | undefined {
  const { country, city, area } = (raw ?? {}) as Record<string, unknown>;
  if (!isCountry(country)) return undefined;
  const text = (value: unknown) => (typeof value === 'string' && toPlace(value).replace(/[|"\\]/g, '')) || undefined;
  const town = text(city);
  return { country, city: town, area: town && text(area) };
}
export const writePlace = (place: Place) => [place.country, place.city, place.area].map((part) => part ?? '').join('|');
export function readPlace(value: string): Place {
  const [country, city, area] = value.split('|');
  return toPlaceChoice({ country, city, area }) ?? {};
}
