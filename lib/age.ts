/**
 * Works out what we may keep from a date of birth. Nobody under 13 can join. For someone aged 13 to 17 we keep
 * only the first day of the month after they turn 18, and for adults nothing at all.
 */
export type Age = { is: 'wrong' } | { is: 'child' } | { is: 'teen'; adultFrom: string } | { is: 'adult' };

export function ageFrom(born: string, now = new Date()): Age {
  const [, y, m, d] = born.match(/^(\d{4})-(\d\d)-(\d\d)$/)?.map(Number) ?? [];
  const date = new Date(Date.UTC(y, m - 1, d));
  if (!y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d || date > now || y < now.getUTCFullYear() - 120) return { is: 'wrong' };
  const turned = (years: number) => new Date(Date.UTC(y + years, m - 1, d)) <= now;
  if (turned(18)) return { is: 'adult' };
  if (!turned(13)) return { is: 'child' };
  return { is: 'teen', adultFrom: new Date(Date.UTC(y + 18, m, 1)).toISOString().slice(0, 10) };
}
