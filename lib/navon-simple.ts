import { AREAS, CAMPUSES, type Campus, type Category } from './catalog.ts';
import { CITIES, cityKey, currencyOf } from './places.ts';
import type { Search, Turn } from './navon-prompt.ts';

// Navon without AI: matches plain words to Portal's own filters. It answers when the AI can't, for example without credit.

const FIX = /\b(repair\w*|fix\w*|mend\w*|servic\w*|broken|crack\w*|spoil\w*|faulty|technician|engineer)\b/;
const DEVICE = /\b(i?phones?|laptops?|macbooks?|computers?|tablets?|ipads?|tvs?|televisions?|screens?|charging|consoles?|playstations?|ps[45]|xbox)\b/;
const CAR = /\b(cars?|vehicles?|suvs?|jeeps?|buses|bus|sienna|toyota|honda|lexus|corolla|camry|highlander|engine|brakes?)\b/;
const COOL = /\b(ac|acs|a\/c|air ?con\w*|inverters?|fridges?|freezers?|generators?|gas refill)\b/;
const HOUSE = /\b(flats?|apartments?|self[- ]?con\w*|houses?|homes?|duplex\w*|bungalows?|bed ?rooms?|lodges?|hostels?)\b/;
const GADGET = /\b(gadgets?|electronics?|samsung|tecno|infinix|headphones?|earphones?|airpods?|speakers?|cameras?|printers?)\b/;
const TRADES = /\b(plumb\w*|electrician|carpent\w*|paint\w*|roof\w*|leak\w*|til(?:er|ers|es|ing)|clean\w*)\b/;
// Words worth looking for in a title, with the word sellers use.
const THINGS: [RegExp, string][] = [
  [/\biphones?\b/, 'iphone'], [/\bmacbooks?\b/, 'macbook'], [/\blaptops?\b/, 'laptop'], [/\b(tvs?|televisions?)\b/, 'tv'], [/\bsamsung\b/, 'samsung'],
  [/\btecno\b/, 'tecno'], [/\binfinix\b/, 'infinix'], [/\bheadphones?\b/, 'headphones'], [/\bspeakers?\b/, 'speaker'], [/\bphones?\b/, 'phone'],
  [/\binverters?\b/, 'inverter'], [/\bgenerators?\b/, 'generator'], [/\bfridges?\b/, 'fridge'], [/\bduplex\w*/, 'duplex'], [/\bself[- ]?con\w*/, 'self'],
  [/\bhighlander\b/, 'highlander'], [/\bcorolla\b/, 'corolla'], [/\bcamry\b/, 'camry'], [/\bsienna\b/, 'sienna'],
];

function kinds(t: string): Category[] | undefined {
  if (/\b(tutor\w*|lessons?|teacher|home ?work|coaching)\b/.test(t)) return ['tutors'];
  if (/\b(barber\w*|salon|hair\w*|make ?up|nails|photo ?shoot|photographer)\b/.test(t)) return ['beauty'];
  if (/\b(logo|flyer|graphic|web ?site|web design\w*|copy ?writ\w*|video edit\w*)\b/.test(t)) return ['online_services'];
  if (/\bmechanics?\b/.test(t) || (FIX.test(t) && CAR.test(t))) return ['car_repair'];
  if (COOL.test(t)) return ['ac_equipment'];
  if (FIX.test(t) && DEVICE.test(t)) return ['gadget_repair'];
  if (TRADES.test(t) || (FIX.test(t) && HOUSE.test(t))) return ['home_repair'];
  if (/\b(room|flat|house) ?mates?\b|\bto share\b|\bshare (a |the |my )?(room|flat|rent)\b/.test(t)) return ['roommates'];
  if (/\b(land|plots?)\b/.test(t)) return ['land'];
  if (HOUSE.test(t)) return /\b(buy|buying|sale|purchase)\b/.test(t) ? ['homes_sale'] : ['homes_rent'];
  if (DEVICE.test(t) || GADGET.test(t)) return ['gadgets'];
  if (CAR.test(t)) return ['car_hire'];
  if (/\brooms?\b/.test(t)) return ['homes_rent', 'roommates'];
  return undefined;
}

const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six'];
function bedrooms(t: string): number | undefined {
  const found = t.match(/\b(\d{1,2}|one|two|three|four|five|six)[- ]*(?:bed|bdr)/);
  if (!found) return undefined;
  return (Number(found[1]) || NUMBERS.indexOf(found[1]) + 1) || undefined;
}

const SIGNS: [RegExp, string][] = [[/₦|\bnaira\b|\bn(?:gn)?\d/, 'NGN'], [/£|\bpounds?\b/, 'GBP'], [/€|\beuros?\b/, 'EUR'], [/gh₵|\bcedis?\b/, 'GHS'], [/\bksh\b|\bkes\b/, 'KES'], [/\bzar\b|\brands?\b/, 'ZAR'], [/\$|\bdollars?\b|\busd\b/, 'USD']];
function amounts(t: string): { min?: number; max?: number } {
  const found: { value: number; before: string }[] = [];
  for (const m of t.matchAll(/(₦|£|€|\$|₵|\bksh|\bn(?:gn)?(?=\d))?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|m|mil|million|b|billion)?(?![\p{L}\d])/gu)) {
    const size = m[3] ? ({ k: 1e3, t: 1e3, m: 1e6, b: 1e9 })[m[3][0]]! : 1;
    const value = Math.round(Number(m[2].replace(/,/g, '')) * size);
    // A bare small number is a size or a count, such as 43 inches.
    if (value >= 1 && (m[1] || m[3] || value >= 5000)) found.push({ value, before: t.slice(Math.max(0, m.index - 16), m.index) });
  }
  if (!found.length) return {};
  if (found.length > 1) return { min: Math.min(found[0].value, found[1].value), max: Math.max(found[0].value, found[1].value) };
  return /\b(above|over|from|at least|more than|minimum)\s*$/.test(found[0].before) ? { min: found[0].value } : { max: found[0].value };
}

const plain = (text: string) => text.toLowerCase().replace(/[-\s]+/g, ' ');
function place(t: string): Pick<Search, 'country' | 'city' | 'area' | 'areas'> {
  const home = { country: 'NG', city: 'Port Harcourt' };
  const area = AREAS.find((a) => new RegExp(`\\b${plain(a)}\\b`).test(t));
  if (area) return { ...home, area };
  if (/\bgra\b/.test(t)) return { ...home, areas: ['New GRA', 'Old GRA'] };
  const campus = (Object.keys(CAMPUSES) as Campus[]).find((key) => new RegExp(`\\b${key}\\b`).test(t) || t.includes(plain(CAMPUSES[key].full)));
  if (campus) return { ...home, areas: CAMPUSES[campus].areas };
  const words = ` ${cityKey(t)} `;
  for (const [country, cities] of Object.entries(CITIES)) {
    const city = cities.find((name) => words.includes(` ${cityKey(name)} `));
    if (city) return { country, city };
  }
  return {};
}

function read(text: string): Partial<Search> {
  const t = plain(text);
  const categories = kinds(t);
  const where = place(t);
  const thing = categories?.[0].endsWith('repair') ? undefined : THINGS.find(([pattern]) => pattern.test(t))?.[1];
  return Object.fromEntries(Object.entries({
    categories, q: thing, beds: bedrooms(t), ...amounts(t), currency: SIGNS.find(([sign]) => sign.test(t))?.[1] ?? currencyOf(where.country), ...where, sort: /\b(cheap\w*|lowest)\b/.test(t) ? 'low' : undefined,
  }).filter(([, value]) => value !== undefined));
}

export function simpleAnswer(turns: Turn[]): { text: string; search: Search | null } {
  const mine = turns.filter((turn) => turn.who === 'you').map((turn) => turn.text);
  const last = plain(mine.at(-1) ?? '');
  if (/\b(scam\w*|fraud\w*|otp|pin|bvn|stole|stolen|pressur\w*|pay (now|first|before)|deposit)\b/.test(last)) {
    return { search: null, text: 'Stop, and don’t pay or share any code. See the item or place in person first, and keep the messages. If money is already gone, tell your bank and the police straight away. Use “Report” on the post or person too.' };
  }
  if (/\b(how|where|want|can i|i am|i'm|i’m)\b.*\b(sell|selling|rent out|advertise|post)\b/.test(last)) {
    return { search: null, text: 'Tap “Post”, then “Sell”, to put up your own listing with photos and a price. If you need something instead, post a request and sellers can come to you.' };
  }
  let search: Partial<Search> = {};
  for (const text of mine) {
    const next = read(text);
    // A new kind of thing starts a new search.
    if (next.categories) search = {};
    if (next.city) search = { ...search, area: undefined, areas: undefined };
    if (next.min !== undefined || next.max !== undefined) search = { ...search, min: undefined, max: undefined };
    search = { ...search, ...next };
  }
  const understood = Object.keys(read(mine.at(-1) ?? '')).length > 0;
  if (!understood) {
    return { search: null, text: 'I’m in simple mode right now, so short requests work best. Tell me the thing, the city and your budget, like “a two-bedroom flat in Woji under 1.5 million”.' };
  }
  return { search: { ...search, sort: search.sort ?? 'new' }, text: 'I matched your words to Portal’s filters. If I picked the wrong thing below, say it another way.' };
}
