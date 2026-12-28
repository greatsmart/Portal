export type Category =
  | 'homes_rent' | 'homes_sale' | 'land' | 'car_hire' | 'home_repair' | 'ac_equipment' | 'car_repair';
export type PriceUnit = 'total' | 'year' | 'month' | 'day' | 'job';

type CategoryInfo = { name: string; tag: string; unit: PriceUnit; property: boolean; advice: string };

const PROPERTY_ADVICE =
  'See the property in person and have a lawyer check the ownership papers before you pay anything.';
const REPAIR_ADVICE = 'Agree the price and the work in writing first, and pay the balance when the job is done.';

/** `tag` is the short label on a listing's picture. */
export const CATEGORIES: Record<Category, CategoryInfo> = {
  homes_rent: { name: 'Homes to rent', tag: 'For rent', unit: 'year', property: true, advice: PROPERTY_ADVICE },
  homes_sale: { name: 'Homes for sale', tag: 'For sale', unit: 'total', property: true, advice: PROPERTY_ADVICE },
  land: { name: 'Land', tag: 'Land for sale', unit: 'total', property: true, advice: PROPERTY_ADVICE },
  car_hire: {
    name: 'Car hire', tag: 'For hire', unit: 'day', property: false,
    advice: 'Check the car and its papers, and agree fuel, driver and damage terms before you pay.',
  },
  home_repair: { name: 'Home repairs', tag: 'Home repairs', unit: 'job', property: false, advice: REPAIR_ADVICE },
  ac_equipment: {
    name: 'AC and equipment', tag: 'AC and equipment', unit: 'total', property: false,
    advice: 'Ask to see the unit running, and get a receipt that names the model.',
  },
  car_repair: { name: 'Car repairs', tag: 'Car repairs', unit: 'job', property: false, advice: REPAIR_ADVICE },
};
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[];
export const isCategory = (value: unknown): value is Category =>
  typeof value === 'string' && Object.hasOwn(CATEGORIES, value);

/** The three tabs of the home page search. */
export const GROUPS = {
  homes: { name: 'Homes and land', any: 'Any kind', categories: ['homes_rent', 'homes_sale', 'land'] },
  cars: { name: 'Cars', any: 'Any car', categories: ['car_hire'] },
  services: { name: 'Services', any: 'Any service', categories: ['home_repair', 'ac_equipment', 'car_repair'] },
} satisfies Record<string, { name: string; any: string; categories: Category[] }>;
export type Group = keyof typeof GROUPS;
export const isGroup = (value: unknown): value is Group => typeof value === 'string' && Object.hasOwn(GROUPS, value);

export const UNITS: Record<PriceUnit, { name: string; after: string }> = {
  total: { name: 'in total', after: '' },
  year: { name: 'a year', after: ' a year' },
  month: { name: 'a month', after: ' a month' },
  day: { name: 'a day', after: ' a day' },
  job: { name: 'a job, starting from', after: ' a job' },
};
export const isUnit = (value: unknown): value is PriceUnit =>
  typeof value === 'string' && Object.hasOwn(UNITS, value);

export const AREAS = [
  'Ada George', 'Borokiri', 'Choba', 'D-Line', 'Diobu', 'Elelenwo', 'Eliozu', 'Mgbuoba', 'New GRA', 'Old GRA',
  'Oyigbo', 'Peter Odili Road', 'Port Harcourt Town', 'Rukpokwu', 'Rumuodara', 'Rumuokoro', 'Rumuokwuta',
  'Rumuola', 'Rumuomasi', 'Stadium Road', 'Trans-Amadi', 'Woji',
];

export const REPORT_REASONS = {
  scam: 'It looks like a scam',
  wrong_details: 'The details are wrong',
  not_theirs: 'It isn’t theirs to sell or rent',
  rude: 'Rude or threatening behaviour',
  other: 'Something else',
} as const;

const number = new Intl.NumberFormat('en-NG');
const short = new Intl.NumberFormat('en-NG', { notation: 'compact', maximumFractionDigits: 1 });
export const count = (n: number) => short.format(n);
export const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;
export const naira = (amount: number) => `₦${number.format(amount)}`;
export function priceText(price: number | null, unit: PriceUnit) {
  if (price === null) return 'Ask for the price';
  return `${unit === 'job' ? 'From ' : ''}${naira(price)}${UNITS[unit].after}`;
}

export function factsText(f: { beds: number | null; baths: number | null; seats: number | null }): string[] {
  return [
    f.beds && plural(f.beds, 'bedroom'), f.baths && plural(f.baths, 'bathroom'), f.seats && plural(f.seats, 'seat'),
  ].filter((fact): fact is string => Boolean(fact));
}

type Linked = { id: string; kind: 'update' | 'listing' | 'request'; listing: { id: string } | null; request: { id: string } | null };
/** Where a post opens: listings and requests have their own pages. */
export function postPath(post: Linked): string {
  if (post.listing) return `/listing/${post.listing.id}`;
  if (post.request) return `/requests/${post.request.id}`;
  return `/p/${post.id}`;
}

/** Turns "0803 123 4567" into "+2348031234567". Returns null when it can't be a phone number. */
export function toPhone(input: string): string | null {
  const digits = input.replace(/[\s().-]/g, '');
  if (/^0[789]\d{9}$/.test(digits)) return `+234${digits.slice(1)}`;
  if (/^234\d{10}$/.test(digits)) return `+${digits}`;
  return /^\+[1-9]\d{7,14}$/.test(digits) ? digits : null;
}
export const whatsappUrl = (phone: string, text: string) =>
  `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

/** Reads "2,500,000" or "₦2500000". Empty means no price; NaN means it wasn't a number. */
export function toAmount(input: string): number | null {
  const cleaned = input.replace(/[₦,\s]/g, '');
  if (!cleaned) return null;
  const amount = /^\d+$/.test(cleaned) ? Number(cleaned) : NaN;
  return amount >= 1 && amount <= 100_000_000_000 ? amount : NaN;
}

/** Reads a small whole number. Empty means not given; NaN means it wasn't one. */
export function toCount(input: string): number | null {
  if (!input.trim()) return null;
  const n = Number(input);
  return Number.isInteger(n) && n >= 1 && n <= 50 ? n : NaN;
}

/** Only allows paths on this site, so a sign-in link can't send people elsewhere. */
export function safePath(value: unknown, fallback = '/account'): string {
  if (typeof value !== 'string' || !/^\/(?![/\\])/.test(value) || /[\\\s]/.test(value)) return fallback;
  return value;
}

export function timeAgo(iso: string, now = Date.now()): string {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  const steps: [number, string][] = [[60, 'minute'], [24, 'hour'], [30, 'day'], [12, 'month'], [Infinity, 'year']];
  let value = minutes;
  for (const [size, name] of steps) {
    if (value < size) return `${value} ${name}${value === 1 ? '' : 's'} ago`;
    value = Math.floor(value / size);
  }
  return '';
}

export const isId = (value: string) => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
