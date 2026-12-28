import type { Alert, BuyerRequest, Comment, Facts, Listing, ListingBrief, Post, Profile, RequestBrief, Review } from './types';

// Made-up people and posts for the preview. None of them are real offers.
// The photos are openly licensed; /photo-credits names the photographers.
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const pic = (...names: string[]) => names.map((name) => `/sample/${name}.webp`);

const person = (
  n: number, handle: string, name: string, area: string, trades: Profile['trades'], is_checked: boolean, followers: number, about: string,
): Profile => ({
  id: id(n), handle, name, area, trades, is_checked, about, followers, phone: null, avatar: null, created_at: hoursAgo(24 * 40 * n),
});

const [homes, cars, cooling, build, motors, ada, boma, femi] = [
  person(1, 'garden-city-homes', 'Garden City Homes', 'New GRA', ['homes_rent', 'homes_sale', 'land'], true, 1284,
    'We let and sell homes across Port Harcourt. We show every property ourselves and never ask for money before you have seen it.'),
  person(2, 'bright-wheels', 'Bright Wheels', 'Trans-Amadi', ['car_hire'], true, 862,
    'Clean cars with or without a driver, for a day or a month. Airport pick-up any time.'),
  person(3, 'ibim-cooling', 'Ibim Cooling', 'Rumuola', ['ac_equipment', 'home_repair'], true, 437,
    'AC installation, gas refill and repair. I also sell tested split units with a three-month guarantee.'),
  person(4, 'tamuno-build', 'Tamuno Build and Repair', 'Ada George', ['home_repair'], false, 215,
    'Plumbing, roofing, tiling and painting. Small jobs welcome.'),
  person(5, 'chidi-autos', 'Chidi Autos', 'Diobu', ['car_repair'], false, 328,
    'Toyota, Honda and Lexus. Diagnosis first, then we agree the price.'),
  person(6, 'ada-n', 'Ada N.', 'Woji', [], false, 34, 'Mum of one, looking for our next flat. I share what I learn on the way.'),
  person(7, 'boma-w', 'Boma W.', 'Eliozu', [], false, 58, ''),
  person(8, 'femi-o', 'Femi O.', 'Old GRA', [], false, 41, ''),
];
export const samplePeople = [homes, cars, cooling, build, motors, ada, boma, femi];

/** The made-up member whose account the preview shows. */
export const SAMPLE_ME = ada.id;
export const sampleFollows = [homes.id, cooling.id];

const listing = (
  n: number, seller: Profile, category: Listing['category'], title: string, price: number | null, price_unit: Listing['price_unit'],
  area: string, hours: number, photos: string[], description: string, facts: Partial<Facts> = {}, papers_checked = false,
): Listing => ({
  id: id(100 + n), seller_id: seller.id, seller, category, title, description, price, price_unit, area, photos,
  beds: null, baths: null, seats: null, ...facts,
  status: 'active', papers_checked, created_at: hoursAgo(hours), post: { id: id(400 + n) }, saved: n === 2,
});

export const sampleListings: Listing[] = [
  listing(1, homes, 'homes_rent', 'Three-bedroom flat with a fitted kitchen', 2_800_000, 'year', 'New GRA', 3, pic('flat-living', 'flat-kitchen', 'flat-bedroom'),
    'First floor of a quiet block of four flats.\n\nAll bedrooms have their own bathroom. Borehole water, a prepaid meter and parking for two cars. The rent covers one year; agency and agreement fees are separate and we will put them in writing.',
    { beds: 3, baths: 3 }, true),
  listing(2, cars, 'car_hire', 'Toyota Highlander with a driver', 85_000, 'day', 'Trans-Amadi', 6, pic('highlander'),
    'Seven seats, working AC and an experienced driver who knows the city.\n\nThe price is for ten hours inside Port Harcourt. Fuel is extra. Ask us about trips to Owerri, Aba or Yenagoa.', { seats: 7 }),
  listing(3, cooling, 'ac_equipment', 'AC servicing and gas refill', 15_000, 'job', 'Rumuola', 11, [],
    'I clean the indoor and outdoor units, check for leaks and top up the gas if it needs it.\n\nThe price is for one split unit. I come to you anywhere in Port Harcourt, usually the same day.'),
  listing(4, homes, 'land', 'Two plots of dry land on a tarred road', 38_000_000, 'total', 'Rukpokwu', 26, pic('land'),
    'Two plots side by side, about 1,000 square metres in all.\n\nSurvey plan and deed are ready for your lawyer to look at. Visits are on weekdays and Saturday mornings.', {}, true),
  listing(5, build, 'home_repair', 'Leaking roofs found and fixed', null, 'job', 'Ada George', 30, pic('roof-tiles'),
    'I check the whole roof, show you photos of the problem, then give you a price before any work starts.\n\nLong-span, stone-coated and concrete roofs.'),
  listing(6, motors, 'car_repair', 'Engine diagnosis and servicing', 20_000, 'job', 'Diobu', 47, pic('engine', 'workshop'),
    'Computer diagnosis, oil and filter change, plugs and brakes.\n\nBring the car in the morning and you can usually have it back the same day.'),
  listing(7, homes, 'homes_sale', 'Four-bedroom duplex in a gated estate', 145_000_000, 'total', 'Peter Odili Road', 52, pic('duplex', 'duplex-kitchen', 'bathroom'),
    'Four bedrooms, a family lounge upstairs and a separate room with its own entrance.\n\nThe estate has security and good drainage. We can arrange a visit within two days.', { beds: 4, baths: 5 }),
  listing(8, cooling, 'ac_equipment', '1.5 HP inverter split unit, tested', 310_000, 'total', 'Rumuola', 70, pic('split-unit'),
    'Used for eight months, cleaned and tested. You can come and see it running before you buy.\n\nInstallation is extra. Three-month guarantee on the compressor.'),
  listing(9, cars, 'car_hire', 'Toyota Corolla, self-drive', 40_000, 'day', 'Trans-Amadi', 98, pic('corolla'),
    'For drivers with a valid licence and one guarantor. A refundable deposit applies.\n\nThe weekly price is lower, so ask us.', { seats: 5 }),
];

const request = (
  n: number, buyer: Profile, category: BuyerRequest['category'], title: string, budget: number | null,
  area: string, hours: number, details: string,
): BuyerRequest => ({
  id: id(200 + n), buyer_id: buyer.id, buyer, category, title, details, budget, area, status: 'open', created_at: hoursAgo(hours), post: { id: id(500 + n) },
});
export const sampleRequests: BuyerRequest[] = [
  request(1, ada, 'homes_rent', 'Two-bedroom flat near Woji or Elelenwo', 1_500_000, 'Woji', 4.5,
    'For a family of three, moving in February. Water and a prepaid meter matter most.'),
  request(2, boma, 'home_repair', 'Plumber for a bathroom leak', 40_000, 'Eliozu', 8,
    'Water is coming through the ceiling below. I am home after 4pm and all day on Saturday.'),
  request(3, femi, 'car_hire', 'Bus for a wedding, 14 seats', 120_000, 'Old GRA', 20,
    'One day, with a driver. Three trips between the church and the hall.'),
  request(4, ada, 'ac_equipment', 'Two AC units installed', null, 'Woji', 60,
    'I already have the units. I need brackets, piping and wiring.'),
];

const comment = (n: number, author: Profile, hours: number, body: string): Comment => ({ id: id(700 + n), author, body, created_at: hoursAgo(hours) });
/** Comments by post. */
export const sampleComments: Record<string, Comment[]> = {
  [id(601)]: [
    comment(1, femi, 1.6, 'I learned this the hard way last July.'),
    comment(2, boma, 1.2, 'How soon should the oil be changed after that?'),
    comment(3, motors, 1, 'The same day if you can, Boma. Water in the oil looks like milky tea.'),
  ],
  [id(401)]: [
    comment(4, boma, 2.5, 'Is the kitchen exactly like the photo?'),
    comment(5, homes, 2.2, 'Yes, cabinets and cooker stay. Come and see it on Saturday from 10am.'),
  ],
  [id(501)]: [comment(6, homes, 3.8, 'We have one in Elelenwo that may suit you. I have sent you a message.')],
  [id(402)]: [comment(7, femi, 4, 'Used them for my sister’s wedding. The driver came early.')],
  [id(602)]: [comment(8, ada, 6, 'The corners look so neat. Do you do kitchens too?'), comment(9, build, 5.5, 'Yes, kitchens and verandas.')],
  [id(502)]: [comment(10, build, 7, 'I can pass by on Saturday morning to look at it.')],
  [id(603)]: [comment(11, femi, 13, 'That wall is a masterpiece.')],
};

const brief = ({ id: key, category, title, description, price, price_unit, area, photos, papers_checked, beds, baths, seats }: Listing): ListingBrief =>
  ({ id: key, category, title, description, price, price_unit, area, photos, papers_checked, beds, baths, seats });
const wanted = ({ id: key, category, title, details, budget, area }: BuyerRequest): RequestBrief => ({ id: key, category, title, details, budget, area });

const post = (key: string, author: Profile, likes: number, created_at: string, rest: Partial<Post>): Post => ({
  id: key, kind: 'update', body: '', photos: [], status: 'live', likes, comments: sampleComments[key]?.length ?? 0, created_at, author,
  listing: null, request: null, liked: key === id(603), saved: key === id(402), ...rest,
});
const listingLikes = [64, 38, 12, 27, 9, 21, 93, 16, 30];
const requestLikes = [7, 3, 11, 2];
export const samplePosts: Post[] = [
  post(id(601), motors, 118, hoursAgo(1.9), {
    photos: pic('flood'),
    body: 'If your car has been sitting in flood water, don’t start it. Water inside the engine bends the rods in seconds, and that is a new engine. Tow it in and let us drain it first.',
  }),
  post(id(602), build, 46, hoursAgo(7), {
    photos: pic('tiling'), body: 'Day two in Rumuigbo. The floor is level, the spacers are in, and grouting is tomorrow morning.',
  }),
  post(id(603), cooling, 72, hoursAgo(14), {
    photos: pic('outdoor-units'), body: 'Somebody’s full-time job is keeping this wall cold. Service your AC every three months and it will never trouble you like this.',
  }),
  post(id(604), cars, 55, hoursAgo(36), {
    photos: pic('jeep'), body: 'Rain or no rain, the airport run left on time. December bookings are nearly full, so write to us early.',
  }),
  post(id(605), ada, 19, hoursAgo(41), {
    body: 'Three viewings this week. My tip: go in the evening too. That is when you find out about the light, the noise and the parking.',
  }),
  ...sampleListings.map((l, i) => post(l.post!.id, samplePeople.find((p) => p.id === l.seller_id)!, listingLikes[i], l.created_at, { kind: 'listing', listing: brief(l) })),
  ...sampleRequests.map((r, i) => post(r.post!.id, samplePeople.find((p) => p.id === r.buyer_id)!, requestLikes[i], r.created_at, { kind: 'request', request: wanted(r) })),
].sort((a, b) => b.created_at.localeCompare(a.created_at));

export const sampleReviews: Record<string, Review[]> = {
  [homes.id]: [
    { id: id(301), rating: 5, body: 'They showed me three flats in one afternoon and the papers matched what they said.', created_at: hoursAgo(300), author: femi },
    { id: id(302), rating: 4, body: 'Honest about the fees from the start. The visit began a little late.', created_at: hoursAgo(700), author: boma },
  ],
  [cooling.id]: [
    { id: id(303), rating: 5, body: 'Came the same day and explained what was wrong. The AC is cold again.', created_at: hoursAgo(120), author: ada },
  ],
};

const aboutPost = (key: string): Alert['post'] => {
  const p = samplePosts.find((one) => one.id === key)!;
  return { id: p.id, kind: p.kind, body: p.body, listing: p.listing, request: p.request };
};
export const sampleAlerts: Alert[] = [
  { id: 5, kind: 'comment', seen: false, created_at: hoursAgo(3.8), actor: homes, post: aboutPost(id(501)), comment: { body: sampleComments[id(501)][0].body } },
  { id: 4, kind: 'like', seen: false, created_at: hoursAgo(4.2), actor: boma, post: aboutPost(id(501)), comment: null },
  { id: 3, kind: 'follow', seen: true, created_at: hoursAgo(28), actor: cooling, post: null, comment: null },
  { id: 2, kind: 'like', seen: true, created_at: hoursAgo(40), actor: femi, post: aboutPost(id(605)), comment: null },
];

export const sampleConversations = [
  {
    id: id(801), other: homes as Profile, unread: true, last_message_at: hoursAgo(3.7),
    messages: [
      { mine: false, hours: 3.9, body: 'Good evening Ada. We have a two-bedroom flat in Elelenwo at ₦1,400,000 a year. Prepaid meter and borehole.', request: 0 },
      { mine: false, hours: 3.7, body: 'You can see it on Saturday between 10am and 1pm. No payment before you have seen it and the papers.' },
    ],
  },
  {
    id: id(802), other: cooling as Profile, unread: false, last_message_at: hoursAgo(118),
    messages: [
      { mine: true, hours: 124, body: 'Hello, my bedroom AC runs but it isn’t cold. Can you come today?', listing: 2 },
      { mine: false, hours: 123, body: 'Yes, I can be in Woji by 3pm. The visit is free if you do the service.' },
      { mine: true, hours: 118, body: 'It is cold again. Thank you!' },
    ],
  },
].map(({ messages, ...conversation }, c) => ({
  ...conversation,
  messages: messages.map((m, i) => {
    const l = 'listing' in m && m.listing !== undefined ? sampleListings[m.listing] : null;
    const r = 'request' in m && m.request !== undefined ? sampleRequests[m.request] : null;
    return {
      id: (c + 1) * 100 + i, sender_id: m.mine ? ada.id : conversation.other.id, body: m.body, created_at: hoursAgo(m.hours),
      listing: l && { id: l.id, title: l.title }, request: r && { id: r.id, title: r.title },
    };
  }),
}));
