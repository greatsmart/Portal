import type { BuyerRequest, Listing, Profile, Review } from './types';

// Made-up people and posts for the preview. None of them are real offers.
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

const person = (
  n: number, handle: string, name: string, area: string, trades: Profile['trades'], is_checked: boolean, about: string,
): Profile => ({ id: id(n), handle, name, area, trades, is_checked, about, phone: null, created_at: hoursAgo(24 * 40 * n) });

const [homes, cars, cooling, build, motors, buyerA, buyerB, buyerC] = [
  person(1, 'garden-city-homes', 'Garden City Homes', 'New GRA', ['homes_rent', 'homes_sale', 'land'], true,
    'We let and sell homes across Port Harcourt. We show every property ourselves and never ask for money before you have seen it.'),
  person(2, 'bright-wheels', 'Bright Wheels', 'Trans-Amadi', ['car_hire'], true,
    'Clean cars with or without a driver, for a day or a month. Airport pick-up any time.'),
  person(3, 'ibim-cooling', 'Ibim Cooling', 'Rumuola', ['ac_equipment', 'home_repair'], true,
    'AC installation, gas refill and repair. I also sell tested split units with a three-month guarantee.'),
  person(4, 'tamuno-build', 'Tamuno Build and Repair', 'Ada George', ['home_repair'], false,
    'Plumbing, roofing, tiling and painting. Small jobs welcome.'),
  person(5, 'chidi-autos', 'Chidi Autos', 'Diobu', ['car_repair'], false,
    'Toyota, Honda and Lexus. Diagnosis first, then we agree the price.'),
  person(6, 'ada-n', 'Ada N.', 'Woji', [], false, ''),
  person(7, 'boma-w', 'Boma W.', 'Eliozu', [], false, ''),
  person(8, 'femi-o', 'Femi O.', 'Old GRA', [], false, ''),
];
export const samplePeople = [homes, cars, cooling, build, motors, buyerA, buyerB, buyerC];

const listing = (
  n: number, seller: Profile, category: Listing['category'], title: string, price: number | null,
  price_unit: Listing['price_unit'], area: string, hours: number, description: string, papers_checked = false,
): Listing => ({
  id: id(100 + n), seller_id: seller.id, seller, category, title, description, price, price_unit, area,
  photos: [], status: 'active', papers_checked, created_at: hoursAgo(hours),
});

export const sampleListings: Listing[] = [
  listing(1, homes, 'homes_rent', 'Three-bedroom flat with a fitted kitchen', 2_800_000, 'year', 'New GRA', 3,
    'First floor of a quiet block of four flats.\n\nAll bedrooms have their own bathroom. Borehole water, a prepaid meter and parking for two cars. The rent covers one year; agency and agreement fees are separate and we will put them in writing.', true),
  listing(2, cars, 'car_hire', 'Toyota Highlander with a driver', 85_000, 'day', 'Trans-Amadi', 6,
    'Seven seats, working AC and an experienced driver who knows the city.\n\nThe price is for ten hours inside Port Harcourt. Fuel is extra. Ask us about trips to Owerri, Aba or Yenagoa.'),
  listing(3, cooling, 'ac_equipment', 'AC servicing and gas refill', 15_000, 'job', 'Rumuola', 9,
    'I clean the indoor and outdoor units, check for leaks and top up the gas if it needs it.\n\nThe price is for one split unit. I come to you anywhere in Port Harcourt, usually the same day.'),
  listing(4, homes, 'land', 'Two plots of dry land, fenced and gated', 38_000_000, 'total', 'Rukpokwu', 26,
    'Two plots side by side on a tarred road, about 1,000 square metres in all.\n\nSurvey plan and deed are ready for your lawyer to look at. Visits are on weekdays and Saturday mornings.', true),
  listing(5, build, 'home_repair', 'Leaking roofs found and fixed', null, 'job', 'Ada George', 30,
    'I check the whole roof, show you photos of the problem, then give you a price before any work starts.\n\nLong-span, stone-coated and concrete roofs.'),
  listing(6, motors, 'car_repair', 'Engine diagnosis and servicing', 20_000, 'job', 'Diobu', 47,
    'Computer diagnosis, oil and filter change, plugs and brakes.\n\nBring the car in the morning and you can usually have it back the same day.'),
  listing(7, homes, 'homes_sale', 'Four-bedroom duplex in a gated estate', 145_000_000, 'total', 'Peter Odili Road', 52,
    'Four bedrooms, a family lounge upstairs and a separate room with its own entrance.\n\nThe estate has security and good drainage. We can arrange a visit within two days.'),
  listing(8, cooling, 'ac_equipment', '1.5 HP inverter split unit, tested', 310_000, 'total', 'Rumuola', 70,
    'Used for eight months, cleaned and tested. You can come and see it running before you buy.\n\nInstallation is extra. Three-month guarantee on the compressor.'),
  listing(9, cars, 'car_hire', 'Toyota Corolla, self-drive', 40_000, 'day', 'Trans-Amadi', 98,
    'For drivers with a valid licence and one guarantor. A refundable deposit applies.\n\nThe weekly price is lower, so ask us.'),
];

const request = (
  n: number, buyer: Profile, category: BuyerRequest['category'], title: string, budget: number | null,
  area: string, hours: number, details: string,
): BuyerRequest => ({
  id: id(200 + n), buyer_id: buyer.id, buyer, category, title, details, budget, area, status: 'open', created_at: hoursAgo(hours),
});
export const sampleRequests: BuyerRequest[] = [
  request(1, buyerA, 'homes_rent', 'Two-bedroom flat near Woji or Elelenwo', 1_500_000, 'Woji', 2,
    'For a family of three, moving in February. Water and a prepaid meter matter most.'),
  request(2, buyerB, 'home_repair', 'Plumber for a bathroom leak', 40_000, 'Eliozu', 5,
    'Water is coming through the ceiling below. I am home after 4pm and all day on Saturday.'),
  request(3, buyerC, 'car_hire', 'Bus for a wedding, 14 seats', 120_000, 'Old GRA', 20,
    'One day, with a driver. Three trips between the church and the hall.'),
  request(4, buyerA, 'ac_equipment', 'Two AC units installed', null, 'Woji', 31,
    'I already have the units. I need brackets, piping and wiring.'),
];

export const sampleReviews: Record<string, Review[]> = {
  [homes.id]: [
    { id: id(301), rating: 5, body: 'They showed me three flats in one afternoon and the papers matched what they said.', created_at: hoursAgo(300), author: buyerC },
    { id: id(302), rating: 4, body: 'Honest about the fees from the start. The visit began a little late.', created_at: hoursAgo(700), author: buyerB },
  ],
  [cooling.id]: [
    { id: id(303), rating: 5, body: 'Came the same day and explained what was wrong. The AC is cold again.', created_at: hoursAgo(120), author: buyerA },
  ],
};
