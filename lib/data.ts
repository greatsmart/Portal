import 'server-only';
import { cache } from 'react';
import type { Category } from './catalog';
import { isId } from './catalog';
import { sampleListings, samplePeople, sampleRequests, sampleReviews } from './sample';
import { isLive } from './supabase/config';
import { db, myId } from './supabase/server';
import type { BuyerRequest, Listing, Person, Profile, Rating, Review } from './types';

const PERSON = 'id, handle, name, is_checked';
const PROFILE = `${PERSON}, about, area, phone, trades, created_at`;
const LISTING = `id, seller_id, category, title, description, price, price_unit, area, photos, status, papers_checked, created_at,
  seller:profiles!listings_seller_id_fkey(${PERSON}, phone)`;
const REQUEST = `id, buyer_id, category, title, details, budget, area, status, created_at,
  buyer:profiles!requests_buyer_id_fkey(${PERSON})`;
export const PAGE_SIZE = 18;

/** Throws on a database error, so a failure shows the error page and never looks like "nothing found". */
function rows<T>(result: { data: unknown; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

export type Filters = {
  q?: string; category?: Category; area?: string; min?: number; max?: number;
  sort?: 'new' | 'low' | 'high'; page?: number;
};

export async function findListings(f: Filters = {}, size = PAGE_SIZE): Promise<{ items: Listing[]; more: boolean }> {
  const from = ((f.page ?? 1) - 1) * size;
  if (!isLive) {
    const words = (f.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    const found = sampleListings.filter((l) => {
      const text = `${l.title} ${l.area} ${l.description}`.toLowerCase();
      return (!f.category || l.category === f.category) && (!f.area || l.area === f.area)
        && (f.min === undefined || (l.price ?? -1) >= f.min) && (f.max === undefined || (l.price ?? Infinity) <= f.max)
        && words.every((w) => text.includes(w));
    });
    if (f.sort === 'low') found.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    if (f.sort === 'high') found.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    return { items: found.slice(from, from + size), more: found.length > from + size };
  }
  let query = (await db()).from('listings').select(LISTING).eq('status', 'active');
  if (f.q) query = query.textSearch('search', f.q, { type: 'websearch', config: 'english' });
  if (f.category) query = query.eq('category', f.category);
  if (f.area) query = query.eq('area', f.area);
  if (f.min !== undefined) query = query.gte('price', f.min);
  if (f.max !== undefined) query = query.lte('price', f.max);
  if (f.sort === 'low' || f.sort === 'high') query = query.order('price', { ascending: f.sort === 'low', nullsFirst: false });
  const items = rows<Listing[]>(await query.order('created_at', { ascending: false }).order('id').range(from, from + size));
  return { items: items.slice(0, size), more: items.length > size };
}

export const getListing = cache(async (id: string): Promise<Listing | null> => {
  if (!isId(id)) return null;
  if (!isLive) return sampleListings.find((l) => l.id === id) ?? null;
  return rows(await (await db()).from('listings').select(LISTING).eq('id', id).maybeSingle());
});

export async function listingsBy(sellerId: string, own = false): Promise<Listing[]> {
  if (!isLive) return sampleListings.filter((l) => l.seller_id === sellerId);
  let query = (await db()).from('listings').select(LISTING).eq('seller_id', sellerId);
  if (!own) query = query.eq('status', 'active');
  return rows(await query.order('created_at', { ascending: false }).limit(100));
}

export async function findRequests(
  f: { category?: Category; categories?: Category[]; page?: number } = {}, size = PAGE_SIZE,
): Promise<{ items: BuyerRequest[]; more: boolean }> {
  const from = ((f.page ?? 1) - 1) * size;
  const wanted = f.category ? [f.category] : f.categories;
  if (!isLive) {
    const found = sampleRequests.filter((r) => !wanted || wanted.includes(r.category));
    return { items: found.slice(from, from + size), more: found.length > from + size };
  }
  let query = (await db()).from('requests').select(REQUEST).eq('status', 'open');
  if (wanted) query = query.in('category', wanted);
  const items = rows<BuyerRequest[]>(await query.order('created_at', { ascending: false }).order('id').range(from, from + size));
  return { items: items.slice(0, size), more: items.length > size };
}

export const getRequest = cache(async (id: string): Promise<BuyerRequest | null> => {
  if (!isId(id)) return null;
  if (!isLive) return sampleRequests.find((r) => r.id === id) ?? null;
  return rows(await (await db()).from('requests').select(REQUEST).eq('id', id).maybeSingle());
});

export async function requestsBy(buyerId: string): Promise<BuyerRequest[]> {
  return rows(await (await db()).from('requests').select(REQUEST).eq('buyer_id', buyerId)
    .order('created_at', { ascending: false }).limit(100));
}

export const getProfile = cache(async (handle: string): Promise<Profile | null> => {
  if (!isLive) return samplePeople.find((p) => p.handle === handle) ?? null;
  return rows(await (await db()).from('profiles').select(PROFILE).eq('handle', handle).maybeSingle());
});

/** The signed-in person's profile, or null. */
export const me = cache(async (): Promise<Profile | null> => {
  const id = await myId();
  if (!id) return null;
  return rows(await (await db()).from('profiles').select(PROFILE).eq('id', id).maybeSingle());
});

export const isTeam = cache(async (): Promise<boolean> => {
  if (!(await myId())) return false;
  return rows(await (await db()).rpc('is_team'));
});

export async function getReviews(sellerId: string): Promise<Review[]> {
  if (!isLive) return sampleReviews[sellerId] ?? [];
  return rows(await (await db()).from('reviews')
    .select(`id, rating, body, created_at, author:profiles!reviews_author_id_fkey(${PERSON})`)
    .eq('seller_id', sellerId).order('created_at', { ascending: false }).limit(50));
}

export async function getRating(sellerId: string): Promise<Rating | null> {
  if (!isLive) {
    const all = sampleReviews[sellerId] ?? [];
    return all.length ? { average: all.reduce((sum, r) => sum + r.rating, 0) / all.length, total: all.length } : null;
  }
  return rows(await (await db()).from('seller_ratings').select('average, total').eq('seller_id', sellerId).maybeSingle());
}

export async function relationTo(sellerId: string) {
  const id = await myId();
  if (!id || id === sellerId) return { follows: false, blocks: false, canReview: false };
  const client = await db();
  const [follow, block, allowed, review] = await Promise.all([
    client.from('follows').select('seller_id').eq('seller_id', sellerId).maybeSingle(),
    client.from('blocks').select('blocked_id').eq('blocked_id', sellerId).maybeSingle(),
    client.rpc('can_review', { seller: sellerId }),
    client.from('reviews').select('id').eq('seller_id', sellerId).eq('author_id', id).maybeSingle(),
  ]);
  return { follows: Boolean(rows(follow)), blocks: Boolean(rows(block)), canReview: rows<boolean>(allowed) && !rows(review) };
}

export async function followedListings(): Promise<Listing[]> {
  const client = await db();
  const followed = rows<{ seller_id: string }[]>(await client.from('follows').select('seller_id').limit(500));
  if (!followed.length) return [];
  return rows(await client.from('listings').select(LISTING).eq('status', 'active')
    .in('seller_id', followed.map((f) => f.seller_id)).order('created_at', { ascending: false }).limit(12));
}

// Messages ------------------------------------------------------------------

type ConversationRow = {
  id: string; last_message_at: string; low: Person; high: Person; reads: { read_at: string }[];
};
export type Conversation = { id: string; last_message_at: string; other: Person; unread: boolean };
const CONVERSATION = `id, last_message_at, low:profiles!conversations_low_id_fkey(${PERSON}),
  high:profiles!conversations_high_id_fkey(${PERSON}), reads:conversation_reads(read_at)`;

const toConversation = (row: ConversationRow, id: string): Conversation => ({
  id: row.id,
  last_message_at: row.last_message_at,
  other: row.low.id === id ? row.high : row.low,
  unread: !row.reads[0] || new Date(row.reads[0].read_at) < new Date(row.last_message_at),
});

export const myConversations = cache(async (): Promise<Conversation[]> => {
  const id = await myId();
  if (!id) return [];
  const found = rows<ConversationRow[]>(await (await db()).from('conversations').select(CONVERSATION)
    .order('last_message_at', { ascending: false }).limit(100));
  return found.map((row) => toConversation(row, id));
});

export async function getConversation(conversationId: string): Promise<Conversation | null> {
  const id = await myId();
  if (!id || !isId(conversationId)) return null;
  const row = rows<ConversationRow | null>(await (await db()).from('conversations').select(CONVERSATION)
    .eq('id', conversationId).maybeSingle());
  return row && toConversation(row, id);
}

export type Message = {
  id: number; sender_id: string; body: string; created_at: string;
  listing: { id: string; title: string } | null; request: { id: string; title: string } | null;
};
export async function getMessages(conversationId: string): Promise<Message[]> {
  const latest = rows<Message[]>(await (await db()).from('messages')
    .select('id, sender_id, body, created_at, listing:listings(id, title), request:requests(id, title)')
    .eq('conversation_id', conversationId).order('id', { ascending: false }).limit(200));
  return latest.reverse();
}

// Team ------------------------------------------------------------------------

export type Report = {
  id: string; reason: string; details: string; created_at: string; reporter: Person;
  profile: Person | null; listing: { id: string; title: string } | null; request: { id: string; title: string } | null;
};
export async function openReports(): Promise<Report[]> {
  return rows(await (await db()).from('reports').select(`id, reason, details, created_at,
    reporter:profiles!reports_reporter_id_fkey(${PERSON}), profile:profiles!reports_profile_id_fkey(${PERSON}),
    listing:listings(id, title), request:requests(id, title)`)
    .eq('resolved', false).order('created_at').limit(100));
}
export type CheckRequest = { note: string; created_at: string; person: Person & { phone: string | null } };
export async function openCheckRequests(): Promise<CheckRequest[]> {
  return rows(await (await db()).from('check_requests')
    .select(`note, created_at, person:profiles!check_requests_user_id_fkey(${PERSON}, phone)`)
    .order('created_at').limit(100));
}
export async function askedForCheck(): Promise<boolean> {
  const id = await myId();
  if (!id) return false;
  return Boolean(rows(await (await db()).from('check_requests').select('user_id').eq('user_id', id).maybeSingle()));
}
