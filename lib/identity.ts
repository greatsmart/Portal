export const ID_KINDS = { passport: 'International passport', driver: 'Driver’s licence', voter: 'Voter’s card', nin: 'NIN slip or national ID card' } as const;

/** Why a deal waits for a person. */
export const REASONS: Record<string, string> = {
  outside: 'Did not come through the site', same_device: 'Buyer and seller used the same device', same_internet: 'Buyer and seller share an internet address',
  reported: 'There is an open scam report', script: 'Acted like a script', new_account: 'Account is under a week old', big_amount: 'Big or unusual amount, no identity check',
  new_device: 'New device', many_deals: 'Many deals in an hour',
};
export const FLAGS: Record<string, string> = { fast: 'Very fast actions', steady: 'Acts at an even beat, like a script', refund: 'Money to give back', payment: 'Paid amount doesn’t match' };

export type ReviewQueue = {
  deals: {
    id: string; title: string; amount: number; currency: string; listed_price: number | null; reasons: string[]; waiting: 'accept' | 'done' | null; held_at: string;
    seller: { id: string; name: string; handle: string }; buyer: { id: string; name: string; handle: string };
    facts: { who: string; step: string; ip: string | null; device: string | null; agent: string | null; days: number; at: string }[] | null;
  }[];
  identities: { id: string; name: string; handle: string; sent_at: string }[];
  flags: { id: string; kind: string; detail: string; created_at: string; name: string; handle: string }[];
  payments: { id: string; amount: number; currency: string; created_at: string; name: string; handle: string }[];
  passed: { title: string; step: string; reasons: string[]; at: string; name: string; handle: string }[];
};
