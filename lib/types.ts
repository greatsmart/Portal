import type { Category, Condition, Group, PriceUnit } from './catalog';

export type Person = { id: string; handle: string; name: string; is_checked: boolean; avatar: string | null };
export type Profile = Person & {
  about: string; area: string; country: string | null; city: string; has_phone: boolean; closed: boolean; trades: Category[]; followers: number; created_at: string;
  deals_done: number; reply_minutes: number | null;
};
export type Facts = { beds: number | null; baths: number | null; seats: number | null; condition: Condition | null };
/** What a card needs to know about a listing. */
export type ListingBrief = Facts & {
  id: string; category: Category; title: string; description: string; price: number | null; price_unit: PriceUnit;
  currency: string; area: string; city: string; country: string; remote: boolean; photos: string[]; papers_checked: boolean;
};
export type Listing = ListingBrief & {
  seller_id: string; status: 'active' | 'taken' | 'hidden'; created_at: string;
  seller: Person & { has_phone: boolean; deals_done: number; reply_minutes: number | null };
  post: { id: string } | null; saved?: boolean;
};
export type RequestBrief = {
  id: string; category: Category; title: string; details: string; budget: number | null; currency: string; area: string; city: string; country: string;
};
export type BuyerRequest = RequestBrief & {
  buyer_id: string; status: 'open' | 'closed' | 'hidden'; created_at: string; buyer: Person; post: { id: string } | null;
};
/** One item in the feed: a free update, or the public face of a listing or a request. */
export type Post = {
  id: string; kind: 'update' | 'listing' | 'request'; body: string; photos: string[];
  status: 'live' | 'done' | 'hidden'; likes: number; comments: number; created_at: string;
  author: Person & { has_phone: boolean; reply_minutes: number | null }; listing: ListingBrief | null; request: RequestBrief | null;
  liked: boolean; saved: boolean;
  /** A post with a video is a reel. Its `tagged` listing is what the video shows. */
  /** Where the same post lives on another site. */
  source?: string | null;
  video: string | null; poster: string | null; tagged: ListingBrief | null;
  /** "Take it or run" votes, and which way this person voted. */
  takes: number; runs: number; vote: boolean | null;
};
export type Reel = Post & { video: string; poster: string };
export type Comment = { id: string; body: string; created_at: string; author: Person };
export type Alert = {
  id: number; kind: 'like' | 'comment' | 'follow' | 'mention' | 'deal' | 'match' | 'check'; seen: boolean; created_at: string; actor: Person;
  post: Pick<Post, 'id' | 'kind' | 'body'> & { listing: { id: string; title: string } | null; request: { id: string; title: string } | null } | null;
  comment: { body: string } | null; deal?: Pick<Deal, 'id' | 'title' | 'status' | 'on_hold'> | null;
};
export type FeedFilter = { following?: boolean; saved?: boolean; author?: string; reels?: boolean; topic?: string; kind?: FeedKind; place?: Place };
/** The chips above the feed. */
export type FeedKind = Group | 'campus';
/** Where somebody is looking. Everything empty means everywhere. */
export type Place = { country?: string; city?: string; area?: string };
export type FeedPage = { items: Post[]; more: boolean };
export type Review = { id: string; rating: number; body: string; created_at: string; author: Person };
export type Rating = { average: number; total: number };
export type FormState = { error?: string; done?: string; at?: number };

export type DealStatus = 'proposed' | 'agreed' | 'done' | 'declined' | 'cancelled';
/** What two people agreed. Portal keeps the record and never holds the money. */
export type Deal = {
  id: string; seller: Person; buyer: Person; proposed_by: string; listing: { id: string; title: string } | null;
  title: string; amount: number; currency: string; terms: string; starts_at: string | null; status: DealStatus;
  /** On hold means a person on the team looks first. The names and listed price are as they were on the day. */
  on_hold?: boolean; seller_name?: string; buyer_name?: string; listed_price?: number | null;
  created_at: string; agreed_at: string | null; done_at: string | null;
};
export type SavedSearch = {
  id: string; words: string; categories: Category[]; country: string | null; city: string; area: string;
  currency: string | null; min_price: number | null; max_price: number | null; created_at: string;
};
export type EmailChoices = { matches: boolean; weekly: boolean };
export type Week = { visitors: number; writers: number; numbers: number; followers: number; deals: number };
export type SellerReport = {
  now: Week; before: Week; reply_minutes: number | null; usual_reply: number | null;
  listings: {
    id: string; title: string; price: number | null; currency: string; price_unit: PriceUnit; visitors: number; writers: number; usual_price: number | null;
  }[];
};
export type Health = {
  asked: number; answered: number; joined: number; returned: number; sellers: number; sellers_asked: number; listings: number; listings_asked: number;
  requests: number; requests_answered: number;
  cities: { country: string; city: string; listings: number; sellers: number; asked: number }[];
  deals: { name: string; handle: string; currency: string; deals: number; total: number }[];
};
export type Menu = { owner_id: string; title: string; note: string; currency: string; phone: string | null; is_open: boolean };
export type MenuItem = { id: string; section: string; name: string; about: string; price: number; available: boolean };
