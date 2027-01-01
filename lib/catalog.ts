import { dialOf, money } from './places.ts';

export type Category =
  | 'homes_rent' | 'roommates' | 'homes_sale' | 'land' | 'car_hire' | 'home_repair' | 'ac_equipment' | 'gadgets' | 'gadget_repair'
  | 'car_repair' | 'tutors' | 'online_services' | 'beauty';
export type PriceUnit = 'total' | 'year' | 'month' | 'day' | 'hour' | 'job';

type CategoryInfo = { name: string; tag: string; unit: PriceUnit; property: boolean; advice: string };

const PROPERTY_ADVICE =
  'See the property in person and have a lawyer check the ownership papers before you pay anything.';
const REPAIR_ADVICE = 'Agree the price and the work in writing first, and pay the balance when the job is done.';

/** `tag` is the short label on a listing's picture. */
export const CATEGORIES: Record<Category, CategoryInfo> = {
  homes_rent: { name: 'Homes to rent', tag: 'For rent', unit: 'year', property: true, advice: PROPERTY_ADVICE },
  roommates: {
    name: 'Roommates', tag: 'Room to share', unit: 'year', property: true,
    advice: 'Meet in a public place first, see the room together, and get the landlord’s agreement in writing before you pay.',
  },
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
  gadgets: {
    name: 'Gadgets', tag: 'Gadgets', unit: 'total', property: false,
    advice: 'Test it before you pay, and get a receipt with the seller’s name. For a phone, dial *#06#, check that the number matches the box, and make sure the last owner has signed out.',
  },
  gadget_repair: {
    name: 'Tech repairs', tag: 'Tech repairs', unit: 'job', property: false,
    advice: 'Back up your files and sign out of your accounts first. Agree the price in a message, and test the device before you pay the balance.',
  },
  car_repair: { name: 'Car repairs', tag: 'Car repairs', unit: 'job', property: false, advice: REPAIR_ADVICE },
  tutors: {
    name: 'Tutors', tag: 'Lessons', unit: 'hour', property: false,
    advice: 'Ask for a short trial lesson, agree the days and the price for each lesson in a deal, and pay for a few lessons at a time. A parent should join a child’s first lesson.',
  },
  online_services: {
    name: 'Online work', tag: 'Online work', unit: 'job', property: false,
    advice: 'Write down what you will get and by when in a deal, look at earlier work, and pay in stages.',
  },
  beauty: {
    name: 'Beauty and photos', tag: 'Beauty and photos', unit: 'job', property: false,
    advice: 'Look at real photos of earlier work, and agree the date, the price and any deposit in a deal.',
  },
};
/** Work that can be done online for someone in any country. The database allows no other kinds. */
export const canBeRemote = (category: string) => category === 'tutors' || category === 'online_services';
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[];
export const isCategory = (value: unknown): value is Category =>
  typeof value === 'string' && Object.hasOwn(CATEGORIES, value);

/** The main kinds: the chips above the feed, on Explore and on Wanted now. */
export const GROUPS = {
  homes: { name: 'Homes', categories: ['homes_rent', 'roommates', 'homes_sale', 'land'] },
  cars: { name: 'Cars', categories: ['car_hire', 'car_repair'] },
  gadgets: { name: 'Gadgets', categories: ['gadgets', 'gadget_repair'] },
  services: { name: 'Services', categories: ['tutors', 'online_services', 'beauty', 'home_repair', 'ac_equipment', 'gadget_repair', 'car_repair'] },
} satisfies Record<string, { name: string; categories: Category[] }>;
export type Group = keyof typeof GROUPS;
/** Work someone does for you. Its card leads with the starting price and how fast they answer. */
export const isWork = (category: Category) => (GROUPS.services.categories as Category[]).includes(category) && category !== 'ac_equipment';
/** The colour of a request: teal for work, amber for homes, cars and things. */
export const wantTone = (category: Category) => (isWork(category) ? 'teal' : 'amber');
export const isGroup = (value: unknown): value is Group => typeof value === 'string' && Object.hasOwn(GROUPS, value);

/** The words people in West Africa use for how used something is. */
export const CONDITIONS = { new: 'Brand new', foreign_used: 'Foreign used', local_used: 'Locally used' } as const;
export type Condition = keyof typeof CONDITIONS;
export const isCondition = (value: unknown): value is Condition => typeof value === 'string' && Object.hasOwn(CONDITIONS, value);
/** Things people buy, where the condition matters. */
export const hasCondition = (category: string) => category === 'gadgets' || category === 'ac_equipment';

export const UNITS: Record<PriceUnit, { name: string; after: string }> = {
  total: { name: 'in total', after: '' },
  year: { name: 'a year', after: ' a year' },
  month: { name: 'a month', after: ' a month' },
  day: { name: 'a day', after: ' a day' },
  hour: { name: 'an hour', after: ' an hour' },
  job: { name: 'a job, starting from', after: ' a job' },
};
export const isUnit = (value: unknown): value is PriceUnit =>
  typeof value === 'string' && Object.hasOwn(UNITS, value);

/** Parts of Port Harcourt, offered as suggestions there. Other cities type their own. */
export const AREAS = [
  'Ada George', 'Alakahia', 'Aluu', 'Borokiri', 'Choba', 'D-Line', 'Diobu', 'Elelenwo', 'Eliozu', 'Mgbuoba', 'New GRA', 'Nkpolu', 'Old GRA',
  'Oyigbo', 'Peter Odili Road', 'Port Harcourt Town', 'Rukpokwu', 'Rumuodara', 'Rumuokoro', 'Rumuokwuta',
  'Rumuola', 'Rumuolumeni', 'Rumuomasi', 'Stadium Road', 'Trans-Amadi', 'Woji',
];

/** Universities, with the areas where their students usually live. */
export const CAMPUSES = {
  uniport: { name: 'UNIPORT', full: 'University of Port Harcourt', areas: ['Choba', 'Alakahia', 'Aluu'] },
  rsu: { name: 'RSU', full: 'Rivers State University', areas: ['Nkpolu', 'Diobu', 'Ada George'] },
  iaue: { name: 'IAUE', full: 'Ignatius Ajuru University of Education', areas: ['Rumuolumeni', 'Ada George'] },
} as const;
export type Campus = keyof typeof CAMPUSES;
export const isCampus = (value: unknown): value is Campus => typeof value === 'string' && Object.hasOwn(CAMPUSES, value);

export const REPORT_REASONS = {
  scam: 'It looks like a scam',
  wrong_details: 'The details are wrong',
  not_theirs: 'It isn’t theirs, or it may be stolen',
  rude: 'Rude or threatening behaviour',
  other: 'Something else',
} as const;

const short = new Intl.NumberFormat('en-NG', { notation: 'compact', maximumFractionDigits: 1 });
export const count = (n: number) => short.format(n);
export const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;
export function priceText(price: number | null, unit: PriceUnit, currency: string) {
  if (price === null) return 'Ask for the price';
  return `${unit === 'job' ? 'From ' : ''}${money(price, currency)}${UNITS[unit].after}`;
}

/** The price in two parts, so a card can make the amount stand out: “₦2,800,000” and “/ year”. */
export const priceParts = (price: number | null, unit: PriceUnit, currency: string): [string, string] =>
  (price === null ? ['Ask for the price', ''] : [`${unit === 'job' ? 'From ' : ''}${money(price, currency)}`, unit === 'total' ? '' : `/ ${unit}`]);

/** Homes that friends can share, so the rent can be split. */
export const canSplit = (l: { category: Category; price: number | null }) =>
  l.price !== null && (l.category === 'homes_rent' || l.category === 'roommates');

export function factsText(f: { beds: number | null; baths: number | null; seats: number | null; condition: Condition | null }): string[] {
  return [
    f.condition && CONDITIONS[f.condition],
    f.beds && plural(f.beds, 'bedroom'), f.baths && plural(f.baths, 'bathroom'), f.seats && plural(f.seats, 'seat'),
  ].filter((fact): fact is string => Boolean(fact));
}

/** How soon a seller usually answers, or null when it isn't worth saying. */
export function replyText(minutes: number | null): string | null {
  if (minutes === null || minutes > 2880) return null;
  if (minutes <= 60) return 'Usually answers within an hour';
  if (minutes <= 1440) return minutes <= 360 ? 'Usually answers within a few hours' : 'Usually answers within a day';
  return 'Usually answers within two days';
}

type Linked = { id: string; kind: 'update' | 'listing' | 'request'; listing: { id: string } | null; request: { id: string } | null };
/** Where a post opens: listings and requests have their own pages. */
export function postPath(post: Linked): string {
  if (post.listing) return `/listing/${post.listing.id}`;
  if (post.request) return `/requests/${post.request.id}`;
  return `/p/${post.id}`;
}


export type Piece = { text: string; kind: 'text' | 'person' | 'topic' };
/** Finds @people and #topics in what somebody wrote. */
export function pieces(text: string): Piece[] {
  const found: Piece[] = [];
  let from = 0;
  for (const match of text.matchAll(/(?<![\p{L}\p{N}@#])(?:@[a-z0-9][a-z0-9-]{1,28}[a-z0-9]|#[\p{L}\p{N}_]{2,40})/giu)) {
    if (match.index > from) found.push({ text: text.slice(from, match.index), kind: 'text' });
    found.push({ text: match[0], kind: match[0][0] === '@' ? 'person' : 'topic' });
    from = match.index + match[0].length;
  }
  if (from < text.length) found.push({ text: text.slice(from), kind: 'text' });
  return found;
}

/** The topic in a web address, or undefined when it isn't one. Letters, numbers and _ only, so it is safe inside a search pattern. */
export const toTopic = (raw: unknown) => (typeof raw === 'string' && /^[\p{L}\p{N}_]{2,40}$/u.test(raw) ? raw.toLowerCase() : undefined);

/** Turns "0803 123 4567" in Nigeria into "+2348031234567". Returns null when it can't be a phone number. */
export function toPhone(input: string, country?: string | null): string | null {
  const digits = input.replace(/[\s().-]/g, '').replace(/^00/, '+');
  const dial = dialOf(country);
  if (dial && /^\d+$/.test(digits)) {
    if (digits.startsWith(dial) && digits.length >= dial.length + 7 && !digits.startsWith('0')) return toPhone(`+${digits}`);
    // Most countries drop the first 0 after the country code. Italy keeps it.
    return toPhone(`+${dial}${country === 'IT' ? digits : digits.replace(/^0/, '')}`);
  }
  return /^\+[1-9]\d{7,14}$/.test(digits) ? digits : null;
}
export const whatsappUrl = (phone: string, text: string) =>
  `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

/** Reads "2,500,000", "₦2500000" or "KES 5 000". Empty means no price; NaN means it wasn't a number. */
export function toAmount(input: string): number | null {
  const cleaned = input.replace(/^\s*(?:[A-Za-z]{2,3}(?=[\s\d])|GH₵|[^\w\s-])\s*/, '').replace(/[,\s]/g, '');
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

/** “37m ago”, for cards where space is short. */
export const timeShort = (iso: string) => timeAgo(iso).replace(/^(\d+) (?:(month)|(\w))\w* ago$/, (_, n, month, unit) => `${n}${month ? 'mo' : unit} ago`);

/** Groups the digits while somebody types: “1500000” becomes “1,500,000”. Anything that isn't a plain amount is left alone. */
export const groupDigits = (text: string) => (/^[\d,\s]+$/.test(text) ? text.replace(/\D/g, '').replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+$)/g, ',') : text);

export const isId = (value: string) => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
