import type { Category, PriceUnit } from './catalog';

export type Person = { id: string; handle: string; name: string; is_checked: boolean };
export type Profile = Person & {
  about: string; area: string; phone: string | null; trades: Category[]; created_at: string;
};
export type Listing = {
  id: string; seller_id: string; category: Category; title: string; description: string;
  price: number | null; price_unit: PriceUnit; area: string; photos: string[];
  status: 'active' | 'taken' | 'hidden'; papers_checked: boolean; created_at: string;
  seller: Person & { phone: string | null };
};
export type BuyerRequest = {
  id: string; buyer_id: string; category: Category; title: string; details: string;
  budget: number | null; area: string; status: 'open' | 'closed' | 'hidden'; created_at: string;
  buyer: Person;
};
export type Review = { id: string; rating: number; body: string; created_at: string; author: Person };
export type Rating = { average: number; total: number };
export type FormState = { error?: string; done?: string; at?: number };
