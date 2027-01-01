import { AREAS, CATEGORY_KEYS, type Category } from './catalog.ts';

/** The page for each service and part of Port Harcourt, with what is worth asking before paying for it. */
const ASK: Record<Category, { name: string; lead: string; ask: string[] }> = {
  homes_rent: { name: 'Homes to rent', lead: 'Flats, self-contained rooms and houses, posted by the people who let them.', ask: ['What is the total for the first year, with agency, agreement and caution fees?', 'Who pays for light, water, security and waste?', 'Does the road or the compound flood when it rains?', 'Who owns the house, and can you meet them or their lawyer?'] },
  roommates: { name: 'Roommates', lead: 'People with a free room, and people who want to share the rent.', ask: ['Has the landlord agreed to another person, in writing?', 'How are rent, light and data shared, and when are they due?', 'What happens to your money if one of you leaves early?'] },
  homes_sale: { name: 'Homes for sale', lead: 'Houses and flats to buy, from owners and agents.', ask: ['What title does the house have, and can your lawyer search it?', 'Is anyone living there now, and when will they leave?', 'Is there a building plan approval?', 'What fees come on top of the price?'] },
  land: { name: 'Land', lead: 'Plots for building, farming or business.', ask: ['Is there a survey plan, and does it match the land you were shown?', 'Who in the family or community must sign?', 'Has the government marked the area for something else?', 'Does the plot flood, and how do you reach it in the rainy season?'] },
  car_hire: { name: 'Car hire', lead: 'Cars and buses by the day, with or without a driver.', ask: ['Is fuel, the driver and parking in the price?', 'What does an extra hour cost?', 'Who pays if the car is damaged or breaks down?', 'Are the papers and the driver’s licence up to date?'] },
  home_repair: { name: 'Home repairs', lead: 'Plumbers, electricians, tilers, painters and carpenters.', ask: ['Is that the price for the work only, or with materials?', 'Can you see photos of a finished job like yours?', 'How long will it take, and what happens if it fails after a week?'] },
  ac_equipment: { name: 'AC and equipment', lead: 'Air conditioners, generators and inverters, with people who install and repair them.', ask: ['Can you see it running before you pay?', 'Is it new, foreign used or locally used?', 'Does the price include installation, pipes and gas?', 'What is covered if it stops working?'] },
  gadgets: { name: 'Gadgets and electronics', lead: 'Phones, laptops, TVs and sound, new and used.', ask: ['Has the last owner signed out of their Apple or Google account?', 'Does the number from *#06# match the box?', 'What has been repaired or replaced?', 'Can you test it for ten minutes before you pay?'] },
  gadget_repair: { name: 'Phone and laptop repairs', lead: 'People who fix screens, batteries, charging and software.', ask: ['Is the part original, and can you see the old one?', 'What does the check cost if you don’t go ahead?', 'How long is the repair covered?', 'Can you watch, or collect it the same day?'] },
  car_repair: { name: 'Car repairs', lead: 'Mechanics, car AC, panel beaters and electricians.', ask: ['Can they show you the fault before the work starts?', 'Who buys the parts, and will you see the receipt?', 'Do they know your model?', 'What if the same fault comes back?'] },
  tutors: { name: 'Tutors and lessons', lead: 'Help with school subjects, exams, languages and skills.', ask: ['Can you have a short trial lesson?', 'What does one lesson cost, and how long is it?', 'Have they taught this exam or level before?', 'Can a parent sit in on the first lesson?'] },
  online_services: { name: 'Online services', lead: 'Design, writing, websites and other work done from anywhere.', ask: ['What exactly will you get, and by when?', 'How many changes are in the price?', 'Who owns the files at the end?'] },
  beauty: { name: 'Beauty and photography', lead: 'Make-up, hair, nails and photographers.', ask: ['Can you see real photos of their own work?', 'Do they come to you, and is transport in the price?', 'What deposit is needed, and when is it given back?'] },
};
const slug = (words: string) => words.toLowerCase().replace(/[^a-z0-9]+/g, '-');
export const SERVICES_BY_SLUG = new Map(CATEGORY_KEYS.map((key) => [slug(ASK[key].name), key]));
const AREA_BY_SLUG = new Map(AREAS.map((name) => [slug(name), name]));
export const serviceInfo = (key: Category) => ASK[key];
export const findPath = (key: Category, area?: string) => `/find/${slug(ASK[key].name)}${area ? `/${slug(area)}` : ''}`;
export const hasArea = (area: string) => AREA_BY_SLUG.has(slug(area));

/** Reads /find/homes-to-rent/woji. Null for anything that isn't a real page. */
export function readFind(where: string[]): { kind: Category; area?: string } | null {
  const kind = SERVICES_BY_SLUG.get(where[0]);
  const area = where[1] === undefined ? undefined : AREA_BY_SLUG.get(where[1]);
  if (!kind || where.length > 2 || (where[1] !== undefined && (!area || kind === 'online_services'))) return null;
  return { kind, area };
}
