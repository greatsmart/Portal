/** Gifts cost points, not money. Everybody starts the day with the same number. */
export const DAILY_POINTS = 200;
export const GIFTS = [
  { key: 'fire', name: 'Fire', sign: '🔥', points: 1 },
  { key: 'puff', name: 'Puff-puff', sign: '🍩', points: 5 },
  { key: 'bole', name: 'Bole and fish', sign: '🐟', points: 10 },
  { key: 'suya', name: 'Suya', sign: '🍢', points: 20 },
  { key: 'jollof', name: 'Party jollof', sign: '🍛', points: 35 },
  { key: 'keke', name: 'Keke ride', sign: '🛺', points: 50 },
  { key: 'crown', name: 'Crown', sign: '👑', points: 100 },
  { key: 'keys', name: 'House keys', sign: '🔑', points: 150 },
] as const;
export type Gift = (typeof GIFTS)[number];
