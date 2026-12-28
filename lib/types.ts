import type { Category, Condition, PriceUnit } from './catalog';

export type Person = { id: string; handle: string; name: string; is_checked: boolean; avatar: string | null };
export type Profile = Person & {
  about: string; area: string; has_phone: boolean; closed: boolean; trades: Category[]; followers: number; created_at: string;
};
export type Facts = { beds: number | null; baths: number | null; seats: number | null; condition: Condition | null };
/** What a card needs to know about a listing. */
export type ListingBrief = Facts & {
  id: string; category: Category; title: string; description: string; price: number | null; price_unit: PriceUnit;
  area: string; photos: string[]; papers_checked: boolean;
};
export type Listing = ListingBrief & {
  seller_id: string; status: 'active' | 'taken' | 'hidden'; created_at: string;
  seller: Person & { has_phone: boolean };
  post: { id: string } | null; saved?: boolean;
};
export type RequestBrief = {
  id: string; category: Category; title: string; details: string; budget: number | null; area: string;
};
export type BuyerRequest = RequestBrief & {
  buyer_id: string; status: 'open' | 'closed' | 'hidden'; created_at: string; buyer: Person; post: { id: string } | null;
};
/** One item in the feed: a free update, or the public face of a listing or a request. */
export type Post = {
  id: string; kind: 'update' | 'listing' | 'request'; body: string; photos: string[];
  status: 'live' | 'done' | 'hidden'; likes: number; comments: number; created_at: string;
  author: Person & { has_phone: boolean }; listing: ListingBrief | null; request: RequestBrief | null;
  liked: boolean; saved: boolean;
  /** A post with a video is a reel. Its `tagged` listing is what the video shows. */
  video: string | null; poster: string | null; tagged: ListingBrief | null;
  /** "Take it or run" votes, and which way this person voted. */
  takes: number; runs: number; vote: boolean | null;
};
export type Reel = Post & { video: string; poster: string };
export type Comment = { id: string; body: string; created_at: string; author: Person };
export type Alert = {
  id: number; kind: 'like' | 'comment' | 'follow' | 'mention'; seen: boolean; created_at: string; actor: Person;
  post: Pick<Post, 'id' | 'kind' | 'body'> & { listing: { id: string; title: string } | null; request: { id: string; title: string } | null } | null;
  comment: { body: string } | null;
};
export type FeedFilter = { following?: boolean; saved?: boolean; author?: string; reels?: boolean; topic?: string };
export type FeedPage = { items: Post[]; more: boolean };
export type Review = { id: string; rating: number; body: string; created_at: string; author: Person };
export type Rating = { average: number; total: number };
export type FormState = { error?: string; done?: string; at?: number };
