import type { Alert, BuyerRequest, Comment, Deal, Facts, Listing, ListingBrief, Menu, MenuItem, Post, Profile, RequestBrief, Review, SavedSearch, SellerReport } from './types';

// Made-up people and posts for the preview. None of them are real offers.
// The photos are openly licensed; /photo-credits names the photographers.
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const pic = (...names: string[]) => names.map((name) => `/sample/${name}.webp`);

const person = (
  n: number, handle: string, name: string, area: string, trades: Profile['trades'], is_checked: boolean, followers: number, about: string,
): Profile => ({
  id: id(n), handle, name, area, trades, is_checked, about, followers, country: 'NG', city: 'Port Harcourt', deals_done: trades.length ? n * 3 : 0, reply_minutes: trades.length ? n * 25 : null, has_phone: false, closed: false, avatar: null, created_at: hoursAgo(24 * 40 * n),
});

const [homes, cars, cooling, build, motors, ada, boma, femi, gadgets, amara, kwame] = [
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
  person(6, 'ada-n', 'Ada N.', 'Woji', [], false, 34, '300 level at UNIPORT, hunting for a place that has light and quiet. I share what I learn on the way.'),
  person(7, 'boma-w', 'Boma W.', 'Choba', ['roommates'], false, 58, 'Final year, engineering. Early sleeper, good cook.'),
  person(8, 'femi-o', 'Femi O.', 'Old GRA', [], false, 41, ''),
  person(9, 'pixel-corner', 'Pixel Corner', 'Rumuokwuta', ['gadgets', 'gadget_repair'], true, 976,
    'Phones, laptops, TVs and sound. Everything is tested in front of you and comes with a receipt. We repair too, and most jobs take a day.'),
  { ...person(10, 'amara-teaches', 'Amara Teaches', 'D-Line', ['tutors'], true, 388,
    'Maths and physics for secondary school and first-year students. Lessons online or at your home in Port Harcourt.'), reply_minutes: 35, deals_done: 41 },
  { ...person(11, 'kwame-studio', 'Kwame Studio', 'Osu', ['online_services', 'beauty'], false, 164,
    'Logos, flyers and event photos from Accra.'), country: 'GH', city: 'Accra', reply_minutes: 140, deals_done: 12 },
];
export const samplePeople = [homes, cars, cooling, build, motors, gadgets, amara, kwame, ada, boma, femi];

/** The made-up member whose account the preview shows. */
export const SAMPLE_ME = ada.id;
export const sampleFollows = [homes.id, cooling.id];

/** The listings the made-up member has saved. */
const SAVED = [1, 2, 13];
const listing = (
  n: number, seller: Profile, category: Listing['category'], title: string, price: number | null, price_unit: Listing['price_unit'],
  area: string, hours: number, photos: string[], description: string, facts: Partial<Facts & Pick<Listing, 'country' | 'city' | 'currency' | 'remote'>> = {}, papers_checked = false,
): Listing => ({
  id: id(100 + n), seller_id: seller.id, seller, category, title, description, price, price_unit, area, photos,
  country: 'NG', city: 'Port Harcourt', currency: 'NGN', remote: false, beds: null, baths: null, seats: null, condition: null, ...facts,
  status: 'active', papers_checked, created_at: hoursAgo(hours), post: { id: id(400 + n) }, saved: SAVED.includes(n),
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
  listing(10, boma, 'roommates', 'Room to share near UNIPORT', 220_000, 'year', 'Choba', 5, pic('flat-bedroom', 'bathroom'),
    'One bed is free in a two-bedroom flat, ten minutes’ walk from the school gate.\n\nYou get your own room and bathroom. We share the kitchen, water and light bills. I am looking for someone calm who washes their plates.', { beds: 1, baths: 1 }),
  listing(11, homes, 'homes_rent', 'Self-contained room in a fenced lodge', 450_000, 'year', 'Alakahia', 29, pic('flat-kitchen'),
    'A room with its own kitchen and bathroom, on the first floor of a gated student lodge.\n\nBorehole water, security at night and a prepaid meter for each room. Agency and agreement fees are separate.', { beds: 1, baths: 1 }),
  listing(12, homes, 'homes_rent', 'Two-bedroom flat for friends, near RSU', 700_000, 'year', 'Diobu', 55, pic('flat-living'),
    'Two big rooms, so two or three friends can share it.\n\nClose to the main road and a short bus ride from the school gate.', { beds: 2, baths: 1 }),
  listing(13, gadgets, 'gadgets', 'Slim 13-inch laptop for school', 385_000, 'total', 'Rumuokwuta', 2, pic('laptop'),
    '8 GB memory and 256 GB storage. The battery lasts about five hours.\n\nCome and test the keyboard, the camera and the charger before you pay. You get a receipt and a two-week guarantee.', { condition: 'foreign_used' }),
  listing(14, gadgets, 'gadgets', '43-inch smart TV', 295_000, 'total', 'Rumuokwuta', 18, pic('smart-tv'),
    'Sealed in the box, with a wall bracket.\n\nWe switch it on in the shop so you can check the screen. Delivery inside Port Harcourt is ₦5,000.', { condition: 'new' }),
  listing(15, gadgets, 'gadget_repair', 'Phone and laptop repairs', 8_000, 'job', 'Rumuokwuta', 12, pic('laptop-repair'),
    'Screens, batteries, charging ports, memory upgrades and water damage.\n\nWe check it while you wait and tell you the price first. If we can’t fix it, you don’t pay.'),
  listing(16, gadgets, 'gadgets', 'Over-ear headphones, clean sound', 38_000, 'total', 'Rumuokwuta', 39, pic('headphones'),
    'Soft pads, a long cable and strong bass. Good for lectures and long bus rides.', { condition: 'foreign_used' }),
  listing(17, boma, 'gadgets', 'Android phone, 128 GB', 92_000, 'total', 'Choba', 8, pic('android-phone'),
    'I have used it for one year and I am changing my phone. No cracks, and the battery is fine.\n\nI still have the box and the receipt. Meet me at the school gate and test it.', { condition: 'local_used' }),
  listing(18, amara, 'tutors', 'Maths lessons, online or at your home', 4_000, 'hour', 'D-Line', 7, [],
    'For WAEC, JAMB and first-year maths.\n\nThe first half hour is free, so you can see if we fit. Online lessons need a phone or laptop with a camera. I send a short note to parents after every lesson.', { remote: true }),
  listing(19, kwame, 'online_services', 'Logo and flyer design in three days', 600, 'job', 'Osu', 21, [],
    'You get two ideas, two rounds of changes, and files for print and social media.\n\nI work with small shops, churches and events in any country.', { country: 'GH', city: 'Accra', currency: 'GHS', remote: true }),
  listing(20, kwame, 'beauty', 'Birthday and graduation photos', 900, 'job', 'Osu', 44, [],
    'One hour outdoors in Accra and 20 edited pictures within a week.\n\nTravel inside Accra is included.', { country: 'GH', city: 'Accra', currency: 'GHS' }),
];

const request = (
  n: number, buyer: Profile, category: BuyerRequest['category'], title: string, budget: number | null,
  area: string, hours: number, details: string,
): BuyerRequest => ({
  id: id(200 + n), buyer_id: buyer.id, buyer, category, title, details, budget, area, country: 'NG', city: 'Port Harcourt', currency: 'NGN', status: 'open', created_at: hoursAgo(hours), post: { id: id(500 + n) },
});
export const sampleRequests: BuyerRequest[] = [
  request(1, ada, 'homes_rent', 'Two-bedroom flat near Woji or Elelenwo', 1_500_000, 'Woji', 4.5,
    'For me and my sister, moving in February. Water and a prepaid meter matter most.'),
  request(2, boma, 'home_repair', 'Plumber for a bathroom leak', 40_000, 'Eliozu', 8,
    'Water is coming through the ceiling below. I am home after 4pm and all day on Saturday.'),
  request(3, femi, 'car_hire', 'Bus for a wedding, 14 seats', 120_000, 'Old GRA', 20,
    'One day, with a driver. Three trips between the church and the hall.'),
  request(4, ada, 'ac_equipment', 'Two AC units installed', null, 'Woji', 60,
    'I already have the units. I need brackets, piping and wiring.'),
  request(5, ada, 'roommates', 'Calm flatmate for next session', 250_000, 'Choba', 10,
    'I read at night with earphones, I cook on Sundays, and I am never late with light money. Anyone near UNIPORT?'),
  request(6, femi, 'gadgets', 'Laptop for coding, 16 GB memory', 500_000, 'Old GRA', 13,
    'Used is fine if the battery is good. I want to test it before I pay.'),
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
  [id(611)]: [
    comment(20, femi, 0.5, 'The living room is bigger than my whole lodge 😭'),
    comment(21, boma, 0.4, '@ada-n if we split this three ways it is not even bad'),
    comment(22, homes, 0.3, 'Viewings are on Saturday from 10am. Come with your people.'),
  ],
  [id(612)]: [comment(23, ada, 2, 'Too late. We tried to start it.'), comment(24, motors, 1.8, 'It is well. Bring it, let us look at it first.')],
  [id(613)]: [comment(25, ada, 4.8, 'I am interested! Is there water?'), comment(26, boma, 4.6, 'Borehole, every day. Come and see it.')],
  [id(614)]: [comment(27, femi, 8, 'Take it. Immediately.'), comment(28, ada, 7.5, 'Run. That money can buy a small street.')],
  [id(615)]: [comment(29, boma, 12, 'The first one. We are not children.')],
  [id(616)]: [comment(30, homes, 20, 'We need you on two of our flats. Check your messages.')],
  [id(617)]: [comment(31, femi, 30, 'This is my hostel in July.')],
  [id(618)]: [comment(32, ada, 0.9, 'So I can still save my final year project? 😭'), comment(33, gadgets, 0.7, 'Yes. Bring it, and don’t charge it again before we open it.')],
  [id(603)]: [comment(11, femi, 13, 'That wall is a masterpiece.')],
};

const brief = ({ id: key, category, title, description, price, price_unit, currency, area, city, country, remote, photos, papers_checked, beds, baths, seats, condition }: Listing): ListingBrief =>
  ({ id: key, category, title, description, price, price_unit, currency, area, city, country, remote, photos, papers_checked, beds, baths, seats, condition });
const wanted = ({ id: key, category, title, details, budget, currency, area, city, country }: BuyerRequest): RequestBrief => ({ id: key, category, title, details, budget, currency, area, city, country });

const post = (key: string, author: Profile, likes: number, created_at: string, rest: Partial<Post>): Post => ({
  id: key, kind: 'update', body: '', photos: [], status: 'live', likes, comments: sampleComments[key]?.length ?? 0, created_at, author,
  listing: null, request: null, liked: key === id(603), saved: SAVED.some((n) => key === id(400 + n)),
  video: null, poster: null, tagged: null, takes: 0, runs: 0, vote: null, ...rest,
});
const listingLikes = [64, 38, 12, 27, 9, 21, 93, 16, 30, 47, 71, 35, 88, 52, 41, 29, 17, 44, 23, 36];
const requestLikes = [7, 3, 11, 2, 18, 6];
const reel = (name: string, body: string, tagged?: number, takes = 0, runs = 0): Partial<Post> => ({
  video: `/reels/${name}.mp4`, poster: `/reels/${name}.webp`, body, takes, runs, tagged: tagged === undefined ? null : brief(sampleListings.find((l) => l.id === id(100 + tagged))!),
});
export const samplePosts: Post[] = [
  post(id(611), homes, 2140, hoursAgo(0.6), reel('flat-tour', 'No filter, no wide-angle tricks. Three bedrooms in New GRA and the light has been steady all week. #housetour #portharcourt', 1, 1312, 204)),
  post(id(618), gadgets, 4120, hoursAgo(1.2), reel('laptop-fix', 'You poured tea on it. Breathe. Switch it off, don’t charge it, bring it. #laptop #students', 15)),
  post(id(612), motors, 5870, hoursAgo(2.6), reel('flood', 'Send this to that friend who drives through anything 😭 @femi-o #carcare', 6)),
  post(id(613), boma, 934, hoursAgo(5.2), reel('room-share', 'My flatmate is graduating so there is a bed free. @ada-n you said you were looking? #uniport #roommates', 10, 486, 61)),
  post(id(614), homes, 3305, hoursAgo(9), reel('duplex', 'Be honest. ₦145m, gated estate, four bedrooms. #takeitorrun', 7, 1650, 1398)),
  post(id(615), cars, 1721, hoursAgo(15), reel('beach-cars', 'Bonny road trip, seven of you, one driver. Which one? #weekend', 2)),
  post(id(616), build, 1188, hoursAgo(22), reel('tiles', 'The corners took longer than the floor. Worth it. #satisfying #tiling')),
  post(id(617), cooling, 2466, hoursAgo(33), reel('cold-wall', 'NEPA bill, please look away 🥶 #ac', 3)),
  post(id(601), motors, 118, hoursAgo(1.9), {
    photos: pic('flood'),
    body: 'If your car has been sitting in flood water, don’t start it. Water inside the engine bends the rods in seconds, and that is a new engine. Tow it in and let us drain it first. #tip',
  }),
  post(id(602), build, 46, hoursAgo(7), {
    photos: pic('tiling'), body: 'Day two in Rumuigbo. The floor is level, the spacers are in, and grouting is tomorrow morning.',
  }),
  post(id(603), cooling, 72, hoursAgo(14), {
    photos: pic('outdoor-units'), body: 'Somebody’s full-time job is keeping this wall cold. Service your AC every three months and it will never trouble you like this. #tip',
  }),
  post(id(604), cars, 55, hoursAgo(36), {
    photos: pic('jeep'), body: 'Rain or no rain, the airport run left on time. December bookings are nearly full, so write to us early.',
  }),
  post(id(605), ada, 19, hoursAgo(41), {
    body: 'Three viewings this week. My tip: go in the evening too. That is when you find out about the light, the noise and the parking. #tip',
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
const deal = (n: number, seller: Profile, title: string, amount: number, status: Deal['status'], hours: number, rest: Partial<Deal> = {}): Deal => ({
  id: id(900 + n), seller, buyer: ada, proposed_by: seller.id, listing: null, title, amount, currency: 'NGN', terms: '', starts_at: null, status,
  created_at: hoursAgo(hours), agreed_at: status === 'proposed' ? null : hoursAgo(hours - 1), done_at: status === 'done' ? hoursAgo(hours - 20) : null, ...rest,
});
export const sampleDeals: Deal[] = [
  deal(1, amara, 'Four maths lessons for my sister', 16_000, 'proposed', 2, {
    starts_at: '2027-01-09T10:00:00', terms: 'Four online lessons of one hour, on Saturdays. If one of us cancels a day before, we move the lesson.', listing: { id: id(118), title: 'Maths lessons, online or at your home' },
  }),
  deal(2, cooling, 'AC servicing and gas refill', 15_000, 'done', 122, { terms: 'One split unit. The visit is free with the service.', listing: { id: id(103), title: 'AC servicing and gas refill' } }),
];
export const sampleSearches: SavedSearch[] = [
  { id: id(951), words: '', categories: ['homes_rent'], country: 'NG', city: 'Port Harcourt', area: '', currency: 'NGN', min_price: null, max_price: 1_500_000, created_at: hoursAgo(90) },
];
const week = (visitors: number, writers: number, numbers: number, followers: number, deals: number) => ({ visitors, writers, numbers, followers, deals });
/** What a seller sees each week. The numbers are made up, like everything in the preview. */
export const sampleReport: SellerReport = {
  now: week(42, 6, 9, 5, 2), before: week(31, 4, 7, 2, 1), reply_minutes: 95, usual_reply: 140,
  listings: [
    { ...brief(sampleListings[2]), visitors: 27, writers: 4, usual_price: 18_000 },
    { ...brief(sampleListings[7]), visitors: 15, writers: 2, usual_price: null },
  ],
};
export const sampleMenu: Menu = { owner_id: ada.id, title: 'Ada’s Kitchen', note: 'Made to order. Ready in about 25 minutes.', currency: 'NGN', phone: null, is_open: true };
export const sampleMenuItems: MenuItem[] = [
  { id: id(971), section: 'Rice', name: 'Jollof rice and chicken', about: 'With fried plantain', price: 3_500, available: true },
  { id: id(972), section: 'Rice', name: 'Fried rice and turkey', about: '', price: 4_500, available: true },
  { id: id(973), section: 'Soups', name: 'Native soup and pounded yam', about: 'Fresh fish and periwinkle', price: 5_000, available: true },
  { id: id(974), section: 'Soups', name: 'Egusi and garri', about: '', price: 3_000, available: false },
  { id: id(975), section: 'Drinks', name: 'Zobo', about: 'Cold, no added sugar', price: 800, available: true },
];
export const sampleAlerts: Alert[] = [
  { id: 8, kind: 'deal', seen: false, created_at: hoursAgo(2), actor: amara, post: null, comment: null, deal: sampleDeals[0] },
  { id: 7, kind: 'match', seen: false, created_at: hoursAgo(3), actor: homes, post: aboutPost(id(411)), comment: null },
  { id: 6, kind: 'mention', seen: false, created_at: hoursAgo(0.4), actor: boma, post: aboutPost(id(611)), comment: { body: sampleComments[id(611)][1].body } },
  { id: 5, kind: 'comment', seen: true, created_at: hoursAgo(3.8), actor: homes, post: aboutPost(id(501)), comment: { body: sampleComments[id(501)][0].body } },
  { id: 4, kind: 'like', seen: true, created_at: hoursAgo(4.2), actor: boma, post: aboutPost(id(501)), comment: null },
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
