import type { Category } from './catalog';

export const ID_KINDS = { passport: 'International passport', driver: 'Driver’s licence', voter: 'Voter’s card', nin: 'NIN slip or national ID card' } as const;

/** Why a deal waits for a person. */
export const REASONS: Record<string, string> = {
  outside: 'Did not come through the site', same_device: 'Buyer and seller used the same device', same_internet: 'Buyer and seller share an internet address',
  reported: 'There is an open scam report', script: 'Acted like a script', new_account: 'Account is under a week old', big_amount: 'Big or unusual amount, no identity check',
  new_device: 'New device', many_deals: 'Many deals in an hour',
};
export const FLAGS: Record<string, string> = { reports: 'Hidden after several reports', fast: 'Very fast actions', steady: 'Acts at an even beat, like a script', refund: 'Money to give back', payment: 'Paid amount doesn’t match' };

export type ReviewQueue = {
  deals: {
    id: string; title: string; amount: number; currency: string; listed_price: number | null; reasons: string[]; waiting: 'accept' | 'done' | null; held_at: string;
    seller: { id: string; name: string; handle: string }; buyer: { id: string; name: string; handle: string };
    facts: { who: string; step: string; ip: string | null; device: string | null; agent: string | null; days: number; at: string }[] | null;
  }[];
  identities: { id: string; name: string; handle: string; sent_at: string }[];
  flags: { id: string; kind: string; detail: string; created_at: string; name: string; handle: string }[];
  listings: { id: string; title: string; category: Category; sent_at: string; papers: number; risky: boolean; name: string; handle: string; known: boolean; identity: string }[];
  posts: { id: string; kind: 'update' | 'request'; video: boolean; words: string; sent_at: string; name: string; handle: string; place: boolean }[];
  payments: { id: string; amount: number; currency: string; created_at: string; name: string; handle: string }[];
  passed: { title: string; step: string; reasons: string[]; at: string; name: string; handle: string }[];
};

/** What a seller sees about their own listing while it waits. */
export type MyCheck = { status: 'waiting' | 'more' | 'refused' | 'approved'; note: string; papers: number; risky: boolean; known: boolean; identity: string };
export type ListingCheck = {
  status: MyCheck['status']; note: string; reply: string; papers: string[]; sent_at: string; shown_before: boolean; risky: boolean; known: boolean; identity: string;
  joined: string; approved: number; refused: number; copies: number;
};
/** An update, reel or request that waits. `place` means the words seem to offer a home, land or a car. */
export type PostCheck = { status: MyCheck['status']; note: string; reply: string; sent_at: string; joined: string; place: boolean; approved: number };
/** The papers that show someone may offer this. */
export const PAPERS: Partial<Record<Category, string>> = {
  homes_rent: 'A paper that shows the home is yours, or a signed letter from the owner that lets you rent it out.',
  homes_sale: 'The ownership papers, such as the C of O, deed or survey, or a signed letter from the owner that lets you sell.',
  land: 'The ownership papers, such as the C of O, deed or survey, or a signed letter from the owner that lets you sell.',
  roommates: 'Your rent receipt or agreement, or a message from the landlord that says you may share.',
  car_hire: 'The vehicle licence, proof of ownership and insurance. If the car isn’t yours, the owner’s letter too.',
};
