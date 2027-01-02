import 'server-only';
import { cache } from 'react';
import type { ListingCheck, MyCheck, PostCheck, ReviewQueue } from './identity';
import type { Category } from './catalog';
import { CAMPUSES, GROUPS, isId, pieces, type Campus } from './catalog';
import { cityKey, currencyOf } from './places';
import {
  sampleAlerts, sampleComments, sampleConversations, sampleDeals, sampleFollows, sampleListings, sampleMenu, sampleMenuItems, samplePeople, sampleReport, samplePosts, sampleRequests, sampleReviews, sampleSearches,
} from './sample';
import { isLive } from './supabase/config';
import { db, myAccount, myId } from './supabase/server';
import type {
  Alert, BuyerRequest, Comment, Deal, EmailChoices, FeedFilter, FeedPage, Health, Listing, Menu, MenuItem, Person, Post, Profile, Rating, Review, SavedSearch, Place, SellerReport,
} from './types';

const PERSON = 'id, handle, name, is_checked, avatar';
const PROFILE = `${PERSON}, about, area, country, city, has_phone, closed, trades, followers, created_at, deals_done, reply_minutes`;
const LISTING_BRIEF = 'id, category, title, description, price, price_unit, currency, area, city, country, remote, photos, papers_checked, beds, baths, seats, condition';
const LISTING = `${LISTING_BRIEF}, seller_id, status, created_at,
  seller:profiles!listings_seller_id_fkey(${PERSON}, has_phone, deals_done, reply_minutes, standing), post:posts!posts_listing_id_fkey(id)`;
const REQUEST_BRIEF = 'id, category, title, details, budget, currency, area, city, country';
const REQUEST = `${REQUEST_BRIEF}, buyer_id, status, created_at,
  buyer:profiles!requests_buyer_id_fkey(${PERSON}), post:posts!posts_request_id_fkey(id)`;
const POST = `id, kind, body, photos, video, poster, source, takes, runs, status, likes, comments, created_at,
  author:profiles!posts_author_id_fkey(${PERSON}, has_phone, reply_minutes),
  listing:listings!posts_listing_id_fkey(${LISTING_BRIEF}), tagged:listings!posts_tagged_id_fkey(${LISTING_BRIEF}), request:requests!posts_request_id_fkey(${REQUEST_BRIEF})`;
export const PAGE_SIZE = 18;

/** Throws on a database error, so a failure shows the error page and never looks like "nothing found". */
function rows<T>(result: { data: unknown; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

// The feed ------------------------------------------------------------------------

const FEED_SIZE = 10;

/** Which of these posts the signed-in person has liked or saved. */
async function marks(table: 'likes' | 'saves', postIds: string[]): Promise<Set<string>> {
  if (!postIds.length || !(await myId())) return new Set();
  const found = rows<{ post_id: string }[]>(await (await db()).from(table).select('post_id').in('post_id', postIds));
  return new Set(found.map((row) => row.post_id));
}
async function votesOn(posts: Post[]): Promise<Map<string, boolean>> {
  const ids = posts.filter((p) => p.tagged).map((p) => p.id);
  if (!ids.length || !(await myId())) return new Map();
  const found = rows<{ post_id: string; take: boolean }[]>(await (await db()).from('votes').select('post_id, take').in('post_id', ids));
  return new Map(found.map((v) => [v.post_id, v.take]));
}
async function withMarks(posts: Post[]): Promise<Post[]> {
  const ids = posts.map((p) => p.id);
  const [liked, saved, votes] = await Promise.all([marks('likes', ids), marks('saves', ids), votesOn(posts)]);
  return posts.map((p) => ({ ...p, liked: liked.has(p.id), saved: saved.has(p.id), vote: votes.get(p.id) ?? null }));
}
async function withSaves(listings: Listing[]): Promise<Listing[]> {
  const saved = await marks('saves', listings.flatMap((l) => l.post?.id ?? []));
  return listings.map((l) => ({ ...l, saved: Boolean(l.post && saved.has(l.post.id)) }));
}
async function followedIds(): Promise<string[]> {
  if (!isLive) return sampleFollows;
  if (!(await myId())) return [];
  return rows<{ seller_id: string }[]>(await (await db()).from('follows').select('seller_id').limit(500)).map((f) => f.seller_id);
}

const CAMPUS_AREAS = [...new Set((Object.keys(CAMPUSES) as Campus[]).flatMap((key) => CAMPUSES[key].areas as readonly string[]))];
/** What a chip above the feed stands for. */
const kindFilter = (kind: FeedFilter['kind']): { categories?: Category[]; areas?: string[] } =>
  (kind === 'campus' ? { categories: ['homes_rent', 'roommates'], areas: CAMPUS_AREAS } : kind ? { categories: [...GROUPS[kind].categories] } : {});
const samePlace = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** Whether something on offer or wanted is where somebody looks. Online work is never too far away. */
const isNear = (one: { country: string; city: string; area: string; remote?: boolean }, place: Place = {}) =>
  one.remote || ((!place.country || one.country === place.country) && (!place.city || cityKey(one.city) === cityKey(place.city)) && (!place.area || samePlace(one.area, place.area)));

/** Newest first. `before` is the time of the last post already shown. */
export async function getFeed(filter: FeedFilter = {}, before?: string, size = FEED_SIZE): Promise<FeedPage> {
  const followed = filter.following ? await followedIds() : null;
  const { categories, areas } = kindFilter(filter.kind);
  const { country, city, area } = filter.place ?? {};
  const placed = Boolean(country || city || area);
  if (!isLive) {
    const about = (p: Post) => p.listing ?? p.tagged ?? p.request;
    const found = samplePosts.filter((p) => { const it = about(p); return it ? (!categories || categories.includes(it.category)) && (!areas || areas.includes(it.area)) && isNear(it, filter.place) : !categories; }).filter((p) => (!followed || followed.includes(p.author.id)) && (!filter.saved || p.saved) && (!filter.reels || p.video)
      && (!filter.topic || pieces(p.body).some((w) => w.text.toLowerCase() === `#${filter.topic}`))
      && (!filter.author || p.author.id === filter.author) && (!before || p.created_at < before));
    return { items: found.slice(0, size), more: found.length > size };
  }
  const client = await db();
  let query = client.from('posts').select(POST);
  if (filter.saved) {
    const saves = rows<{ post_id: string }[]>(await client.from('saves').select('post_id').order('created_at', { ascending: false }).limit(200));
    query = query.in('id', saves.map((s) => s.post_id));
  } else {
    query = query.eq('status', 'live');
  }
  if (categories || placed) {
    // A post is about one thing at most: a listing, the listing a reel shows, or a request. Keep it when that thing fits.
    const here = [country && `country.eq.${country}`, area && `area.ilike.${quoted(area.replace(/[\\%_*]/g, ''))}`].filter(Boolean);
    for (const about of ['listing', 'tagged', 'request'] as const) {
      if (categories) query = query.in(`${about}.category`, categories);
      if (areas) query = query.in(`${about}.area`, areas);
      if (!placed) continue;
      const where = [...here, city && (about === 'request' ? `city.ilike.${quoted(city.replace(/[\\%_*]/g, ''))}` : `city_key.eq.${quoted(cityKey(city))}`)].filter(Boolean).join(',');
      query = query.or(about === 'request' ? `and(${where})` : `remote.is.true,and(${where})`, { referencedTable: about });
    }
    // Plain updates aren't tied to a place, so they stay unless one kind was asked for.
    query = query.or(`listing.not.is.null,tagged.not.is.null,request.not.is.null${categories ? '' : ',and(listing_id.is.null,tagged_id.is.null,request_id.is.null)'}`);
  }
  if (followed) query = query.in('author_id', followed);
  if (filter.reels) query = query.not('video', 'is', null);
  if (filter.topic) query = query.filter('body', 'imatch', `(^|[^[:alnum:]_@#])#${filter.topic}($|[^[:alnum:]_])`);
  if (filter.author) query = query.eq('author_id', filter.author);
  if (before) query = query.lt('created_at', before);
  const items = rows<Post[]>(await query.order('created_at', { ascending: false }).limit(size + 1));
  return { items: await withMarks(items.slice(0, size)), more: items.length > size };
}

export const getPost = cache(async (id: string): Promise<Post | null> => {
  if (!isId(id)) return null;
  if (!isLive) return samplePosts.find((p) => p.id === id) ?? null;
  const post = rows<Post | null>(await (await db()).from('posts').select(POST).eq('id', id).maybeSingle());
  return post && (await withMarks([post]))[0];
});

export async function getComments(postId: string): Promise<Comment[]> {
  if (!isId(postId)) return [];
  if (!isLive) return sampleComments[postId] ?? [];
  const newest = rows<Comment[]>(await (await db()).from('comments')
    .select(`id, body, created_at, author:profiles!comments_author_id_fkey(${PERSON})`)
    .eq('post_id', postId).order('created_at', { ascending: false }).limit(200));
  return newest.reverse();
}

/** Sellers the person doesn't follow yet, most followed first. */
export async function sellersToFollow(size = 4): Promise<Profile[]> {
  const [id, followed] = await Promise.all([myId(), followedIds()]);
  const skip = id ? [...followed, id] : followed;
  if (!isLive) return samplePeople.filter((p) => p.trades.length && !skip.includes(p.id)).slice(0, size);
  let query = (await db()).from('profiles').select(PROFILE).neq('trades', '{}').eq('closed', false);
  if (skip.length) query = query.not('id', 'in', `(${skip.join(',')})`);
  return rows(await query.order('followers', { ascending: false }).order('id').limit(size));
}

export async function findPeople(q: string, size = 6): Promise<Profile[]> {
  const words = q.replace(/[^\p{L}\p{N} -]/gu, ' ').trim();
  if (words.length < 2) return [];
  const handle = words.toLowerCase().replaceAll(' ', '-');
  if (!isLive) return samplePeople.filter((p) => p.name.toLowerCase().includes(words.toLowerCase()) || p.handle.includes(handle)).slice(0, size);
  return rows(await (await db()).from('profiles').select(PROFILE).eq('closed', false).or(`name.ilike."%${words}%",handle.ilike."%${handle}%"`)
    .order('followers', { ascending: false }).limit(size));
}

export async function getAlerts(): Promise<Alert[]> {
  if (!isLive) return sampleAlerts;
  return rows(await (await db()).from('alerts').select(`id, kind, seen, created_at,
    actor:profiles!alerts_actor_id_fkey(${PERSON}), comment:comments!alerts_comment_id_fkey(body),
    post:posts!alerts_post_id_fkey(id, kind, body, listing:listings!posts_listing_id_fkey(id, title), request:requests!posts_request_id_fkey(id, title)), deal:deals!alerts_deal_id_fkey(id, title, status, on_hold)`)
    .order('id', { ascending: false }).limit(60));
}
export async function unseenAlerts(): Promise<number> {
  if (!isLive) return sampleAlerts.filter((a) => !a.seen).length;
  if (!(await myId())) return 0;
  const { count, error } = await (await db()).from('alerts').select('id', { count: 'exact', head: true }).eq('seen', false);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

// Listings, requests and people ---------------------------------------------------------

export type Filters = {
  q?: string; categories?: Category[]; country?: string; city?: string; area?: string; areas?: readonly string[]; remote?: boolean;
  /** Prices in different currencies can't be compared, so a price filter or order looks at one currency only. */
  currency?: string; min?: number; max?: number; beds?: number; /** Only sellers whose name Portal has checked. */ checked?: boolean; sort?: 'new' | 'low' | 'high' | 'best'; page?: number;
};
/** The one currency these filters compare prices in, or undefined when they don't look at prices. */
export const priceCurrency = (f: Filters) =>
  (f.min !== undefined || f.max !== undefined || f.sort === 'low' || f.sort === 'high' ? f.currency ?? currencyOf(f.country) ?? 'NGN' : undefined);

/** Text inside a filter that joins several conditions. */
const quoted = (text: string) => `"${text.replace(/["\\]/g, '')}"`;

export async function findListings(f: Filters = {}, size = PAGE_SIZE): Promise<{ items: Listing[]; more: boolean }> {
  const from = ((f.page ?? 1) - 1) * size;
  const currency = priceCurrency(f);
  const city = f.city && cityKey(f.city);
  if (!isLive) {
    const words = (f.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
    const found = sampleListings.filter((l) => {
      const text = `${l.title} ${l.area} ${l.city} ${l.description}`.toLowerCase();
      return (!f.categories || f.categories.includes(l.category)) && (!f.remote || l.remote)
        && (l.remote || ((!f.country || l.country === f.country) && (!city || cityKey(l.city) === city) && (!f.area || l.area.toLowerCase() === f.area.toLowerCase())))
        && (!f.areas || f.areas.includes(l.area)) && (!currency || l.currency === currency)
        && (f.min === undefined || (l.price ?? -1) >= f.min) && (f.max === undefined || (l.price ?? Infinity) <= f.max)
        && (!f.beds || (l.beds ?? 0) >= f.beds) && (!f.checked || l.seller.is_checked) && words.every((w) => text.includes(w));
    });
    if (f.sort === 'low') found.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    if (f.sort === 'high') found.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    if (f.sort === 'best') found.sort((a, b) => b.seller.deals_done - a.seller.deals_done);
    return { items: found.slice(from, from + size), more: found.length > from + size };
  }
  let query = (await db()).from('listings').select<string, Listing>(f.checked ? LISTING.replace('_fkey(', '_fkey!inner(') : LISTING).eq('status', 'active');
  if (f.checked) query = query.eq('seller.is_checked', true);
  if (f.q) query = query.textSearch('search', f.q, { type: 'websearch', config: 'english' });
  if (f.categories) query = query.in('category', f.categories);
  if (f.remote) query = query.eq('remote', true);
  else if (f.country || city || f.area) {
    // Online work is never too far away, so it shows wherever somebody looks.
    const here = [f.country && `country.eq.${f.country}`, city && `city_key.eq.${quoted(city)}`, f.area && `area.ilike.${quoted(f.area.replace(/[\\%_*]/g, ''))}`];
    query = query.or(`remote.is.true,and(${here.filter(Boolean).join(',')})`);
  }
  if (f.areas) query = query.in('area', [...f.areas]);
  if (currency) query = query.eq('currency', currency);
  if (f.min !== undefined) query = query.gte('price', f.min);
  if (f.max !== undefined) query = query.lte('price', f.max);
  if (f.beds) query = query.gte('beds', f.beds);
  if (f.sort === 'low' || f.sort === 'high') query = query.order('price', { ascending: f.sort === 'low', nullsFirst: false });
  // The database can only sort by a seller field that LISTING also asks for.
  if (f.sort === 'best') query = query.order('seller(standing)', { ascending: false });
  const items = rows<Listing[]>(await query.order('created_at', { ascending: false }).order('id').range(from, from + size));
  return { items: await withSaves(items.slice(0, size)), more: items.length > size };
}

/** How many rooms, lodges and shared flats are on offer near each school. */
export async function campusCounts(): Promise<Record<Campus, number>> {
  const keys = Object.keys(CAMPUSES) as Campus[];
  const kinds: Category[] = ['homes_rent', 'roommates'];
  const totals = await Promise.all(keys.map(async (key) => {
    const areas = CAMPUSES[key].areas as readonly string[];
    if (!isLive) return sampleListings.filter((l) => kinds.includes(l.category) && areas.includes(l.area)).length;
    const { count, error } = await (await db()).from('listings').select('id', { count: 'exact', head: true }).eq('status', 'active').eq('country', 'NG').in('category', kinds).in('area', [...areas]);
    if (error) throw new Error(error.message);
    return count ?? 0;
  }));
  return Object.fromEntries(keys.map((key, i) => [key, totals[i]])) as Record<Campus, number>;
}

export async function savedCount(): Promise<number> {
  if (!isLive) return samplePosts.filter((p) => p.saved).length;
  if (!(await myId())) return 0;
  const { count, error } = await (await db()).from('saves').select('post_id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  return count ?? 0;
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
  return withSaves(rows(await query.order('created_at', { ascending: false }).limit(100)));
}

export async function findRequests(
  f: { category?: Category; categories?: Category[]; country?: string; city?: string; areas?: readonly string[]; page?: number } = {}, size = PAGE_SIZE,
): Promise<{ items: BuyerRequest[]; more: boolean }> {
  const from = ((f.page ?? 1) - 1) * size;
  const wanted = f.category ? [f.category] : f.categories;
  if (!isLive) {
    const found = sampleRequests.filter((r) => (!wanted || wanted.includes(r.category)) && (!f.country || r.country === f.country) && (!f.city || cityKey(r.city) === cityKey(f.city)) && (!f.areas || f.areas.includes(r.area)));
    return { items: found.slice(from, from + size), more: found.length > from + size };
  }
  let query = (await db()).from('requests').select(REQUEST).eq('status', 'open');
  if (wanted) query = query.in('category', wanted);
  if (f.country) query = query.eq('country', f.country);
  if (f.city) query = query.ilike('city', f.city.replace(/[\\%_*]/g, ''));
  if (f.areas) query = query.in('area', [...f.areas]);
  const items = rows<BuyerRequest[]>(await query.order('created_at', { ascending: false }).order('id').range(from, from + size));
  return { items: items.slice(0, size), more: items.length > size };
}

export const getRequest = cache(async (id: string): Promise<BuyerRequest | null> => {
  if (!isId(id)) return null;
  if (!isLive) return sampleRequests.find((r) => r.id === id) ?? null;
  return rows(await (await db()).from('requests').select(REQUEST).eq('id', id).maybeSingle());
});

export async function requestsBy(buyerId: string): Promise<BuyerRequest[]> {
  if (!isLive) return sampleRequests.filter((r) => r.buyer_id === buyerId);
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
  if (!isLive) return samplePeople.find((p) => p.id === id) ?? null;
  return rows(await (await db()).from('profiles').select(PROFILE).eq('id', id).maybeSingle());
});

/** 'needs_code' is a team member who hasn't used two-step sign-in, so the team tools stay locked. */
export const teamAccess = async () => (await myAccount())?.team ?? 'no';
export const isTeam = async () => (await teamAccess()) === 'yes';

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

/** Which of these people the signed-in person follows. */
export async function relationsTo(people: string[]): Promise<string[]> {
  const followed = await followedIds();
  return [...new Set(people)].filter((id) => followed.includes(id));
}

export async function relationTo(sellerId: string) {
  const id = await myId();
  if (!id || id === sellerId) return { follows: false, blocks: false, canReview: false };
  if (!isLive) return { follows: sampleFollows.includes(sellerId), blocks: false, canReview: false };
  const client = await db();
  const [follow, block, allowed, review] = await Promise.all([
    client.from('follows').select('seller_id').eq('seller_id', sellerId).maybeSingle(),
    client.from('blocks').select('blocked_id').eq('blocked_id', sellerId).maybeSingle(),
    client.rpc('can_review', { seller: sellerId }),
    client.from('reviews').select('id').eq('seller_id', sellerId).eq('author_id', id).maybeSingle(),
  ]);
  return { follows: Boolean(rows(follow)), blocks: Boolean(rows(block)), canReview: rows<boolean>(allowed) && !rows(review) };
}

// Messages ------------------------------------------------------------------

type ConversationRow = {
  id: string; last_message_at: string; low: Person; high: Person; reads: { read_at: string }[];
  latest: { body: string; sender_id: string }[];
};
export type Conversation = { id: string; last_message_at: string; other: Person; unread: boolean; latest: { body: string; mine: boolean } | null };
const CONVERSATION = `id, last_message_at, low:profiles!conversations_low_id_fkey(${PERSON}),
  high:profiles!conversations_high_id_fkey(${PERSON}), reads:conversation_reads(read_at), latest:messages(body, sender_id)`;

const toConversation = (row: ConversationRow, id: string): Conversation => ({
  id: row.id,
  last_message_at: row.last_message_at,
  other: row.low.id === id ? row.high : row.low,
  unread: !row.reads[0] || new Date(row.reads[0].read_at) < new Date(row.last_message_at),
  latest: row.latest[0] ? { body: row.latest[0].body, mine: row.latest[0].sender_id === id } : null,
});
const sampleConversation = ({ messages, ...c }: (typeof sampleConversations)[number]): Conversation => {
  const last = messages[messages.length - 1];
  return { ...c, latest: { body: last.body, mine: last.sender_id !== c.other.id } };
};

export const myConversations = cache(async (): Promise<Conversation[]> => {
  const id = await myId();
  if (!id) return [];
  if (!isLive) return sampleConversations.map(sampleConversation);
  const found = rows<ConversationRow[]>(await (await db()).from('conversations').select(CONVERSATION)
    .order('last_message_at', { ascending: false }).limit(100)
    .order('id', { referencedTable: 'latest', ascending: false }).limit(1, { referencedTable: 'latest' }));
  return found.map((row) => toConversation(row, id));
});

export async function getConversation(conversationId: string): Promise<Conversation | null> {
  const id = await myId();
  if (!id || !isId(conversationId)) return null;
  if (!isLive) {
    const found = sampleConversations.find((c) => c.id === conversationId);
    return found ? sampleConversation(found) : null;
  }
  const row = rows<ConversationRow | null>(await (await db()).from('conversations').select(CONVERSATION)
    .eq('id', conversationId)
    .order('id', { referencedTable: 'latest', ascending: false }).limit(1, { referencedTable: 'latest' }).maybeSingle());
  return row && toConversation(row, id);
}

export type Message = {
  id: number; sender_id: string; body: string; created_at: string;
  listing: { id: string; title: string } | null; request: { id: string; title: string } | null;
};
export async function getMessages(conversationId: string): Promise<Message[]> {
  if (!isLive) return sampleConversations.find((c) => c.id === conversationId)?.messages ?? [];
  const latest = rows<Message[]>(await (await db()).from('messages')
    .select('id, sender_id, body, created_at, listing:listings!messages_listing_id_fkey(id, title), request:requests!messages_request_id_fkey(id, title)')
    .eq('conversation_id', conversationId).order('id', { ascending: false }).limit(200));
  return latest.reverse();
}

// Deals, searches, reports and menus ----------------------------------------------

const DEAL = `id, proposed_by, title, amount, currency, terms, starts_at, status, on_hold, seller_name, buyer_name, listed_price, created_at, agreed_at, done_at,
  seller:profiles!deals_seller_id_fkey(${PERSON}), buyer:profiles!deals_buyer_id_fkey(${PERSON}), listing:listings!deals_listing_id_fkey(id, title)`;
export async function myDeals(other?: string): Promise<Deal[]> {
  const id = await myId();
  if (!id) return [];
  if (!isLive) return sampleDeals.filter((d) => !other || d.seller.id === other || d.buyer.id === other);
  let query = (await db()).from('deals').select(DEAL);
  if (other) query = query.or(`seller_id.eq.${other},buyer_id.eq.${other}`);
  return rows(await query.order('created_at', { ascending: false }).limit(other ? 20 : 200));
}
export const getDeal = cache(async (id: string): Promise<Deal | null> => {
  if (!isId(id) || !(await myId())) return null;
  if (!isLive) return sampleDeals.find((d) => d.id === id) ?? null;
  return rows(await (await db()).from('deals').select(DEAL).eq('id', id).maybeSingle());
});

export async function mySearches(): Promise<SavedSearch[]> {
  if (!isLive) return sampleSearches;
  if (!(await myId())) return [];
  return rows(await (await db()).from('saved_searches')
    .select('id, words, categories, country, city, area, currency, min_price, max_price, created_at').order('created_at', { ascending: false }));
}
export async function myEmailChoices(): Promise<EmailChoices> {
  const none = { matches: false, weekly: false };
  if (!isLive || !(await myId())) return none;
  return rows<EmailChoices | null>(await (await db()).from('email_choices').select('matches, weekly').maybeSingle()) ?? none;
}
export async function myReport(): Promise<SellerReport> {
  return isLive ? rows(await (await db()).rpc('my_report')) : sampleReport;
}
export const marketHealth = async (): Promise<Health> => rows(await (await db()).rpc('market_health'));

export const getMenu = cache(async (owner: string): Promise<{ menu: Menu; items: MenuItem[] } | null> => {
  if (!isLive) return owner === sampleMenu.owner_id ? { menu: sampleMenu, items: sampleMenuItems } : null;
  const client = await db();
  const menu = rows<Menu | null>(await client.from('menus').select('owner_id, title, note, currency, phone, is_open').eq('owner_id', owner).maybeSingle());
  if (!menu) return null;
  return { menu, items: rows(await client.from('menu_items').select('id, section, name, about, price, available').eq('owner_id', owner).order('created_at').limit(200)) };
});

// Team ------------------------------------------------------------------------

export type Report = {
  id: string; reason: string; details: string; created_at: string; reporter: Person;
  profile: Person | null; listing: { id: string; title: string } | null; request: { id: string; title: string } | null;
  post: { id: string; body: string } | null; comment: { id: string; body: string; post_id: string; author: Person } | null;
};
export async function openReports(): Promise<Report[]> {
  return rows(await (await db()).from('reports').select(`id, reason, details, created_at,
    reporter:profiles!reports_reporter_id_fkey(${PERSON}), profile:profiles!reports_profile_id_fkey(${PERSON}, closed),
    listing:listings!reports_listing_id_fkey(id, title), request:requests!reports_request_id_fkey(id, title),
    post:posts!reports_post_id_fkey(id, body),
    comment:comments!reports_comment_id_fkey(id, body, post_id, author:profiles!comments_author_id_fkey(${PERSON}))`)
    .eq('resolved', false).order('created_at').limit(100));
}
/** Everything that waits for a person on the team. */
export async function reviewQueue(): Promise<ReviewQueue> {
  const client = await db();
  const [queue, listings, posts] = await Promise.all([client.rpc('review_queue'), client.rpc('listing_queue'), client.rpc('post_queue')]);
  return { ...rows<Omit<ReviewQueue, 'listings' | 'posts'>>(queue), listings: rows(listings), posts: rows(posts) };
}
/** Where the signed-in seller's own listing stands with the team. */
export async function myListingCheck(listing: string): Promise<MyCheck | null> {
  if (!isLive) return null;
  return rows<MyCheck | null>(await (await db()).rpc('my_listing_check', { listing }).maybeSingle());
}
/** Where the signed-in person's own update, reel or request stands with the team. */
export async function myPostCheck(post: string): Promise<Pick<MyCheck, 'status' | 'note'> | null> {
  if (!isLive || !isId(post)) return null;
  return rows<Pick<MyCheck, 'status' | 'note'> | null>(await (await db()).rpc('my_post_check', { post }).maybeSingle());
}
export const openPostCheck = async (post: string): Promise<PostCheck | null> => rows(await (await db()).rpc('open_post_check', { post }));
/** The person's own updates and reels that aren't showing. */
export async function myHiddenPosts(author: string): Promise<{ id: string; body: string; video: string | null }[]> {
  if (!isLive) return [];
  return rows(await (await db()).from('posts').select('id, body, video').eq('author_id', author).eq('kind', 'update').eq('status', 'hidden').order('created_at', { ascending: false }).limit(50));
}
/** One listing that waits, with its papers as links that stop after two minutes. The database writes down who looked. */
export async function openListingCheck(listing: string): Promise<(ListingCheck & { photos: string[] }) | null> {
  const client = await db();
  const found = rows<ListingCheck | null>(await client.rpc('open_listing_check', { listing }));
  if (!found) return null;
  const { data } = found.papers.length ? await client.storage.from('papers').createSignedUrls(found.papers, 120) : { data: [] };
  return { ...found, photos: (data ?? []).flatMap((d) => d.signedUrl ?? []) };
}
/** One person's identity photos, as links that stop working after two minutes. The database writes down who looked. */
export async function openIdentity(person: string) {
  const client = await db();
  const found = rows<{ name: string; handle: string; legal_name: string; kind: string; document: string; face: string; status: string; sent_at: string } | null>(await client.rpc('open_identity', { person }).maybeSingle());
  if (!found) return null;
  const { data } = await client.storage.from('identity').createSignedUrls([found.document, found.face], 120);
  return { ...found, photos: (data ?? []).map((d) => d.signedUrl) };
}
export type CheckRequest = { note: string; created_at: string; person: Person & { phone: string | null } };
export async function openCheckRequests(): Promise<CheckRequest[]> {
  const client = await db();
  const asked = rows(await client.from('check_requests')
    .select(`note, created_at, person:profiles!check_requests_user_id_fkey(${PERSON}, has_phone)`)
    .order('created_at').limit(100)) as unknown as { note: string; created_at: string; person: Person & { has_phone: boolean } }[];
  return Promise.all(asked.map(async (a) => ({
    ...a, person: { ...a.person, phone: a.person.has_phone ? (await client.rpc('phone_of', { person: a.person.id })).data as string | null : null },
  })));
}
export async function askedForCheck(): Promise<boolean> {
  const id = await myId();
  if (!isLive || !id) return false;
  return Boolean(rows(await (await db()).from('check_requests').select('user_id').eq('user_id', id).maybeSingle()));
}
export async function myPlan(): Promise<{ price: number; currency: string; renews_on: string; cancelled_at: string | null } | null> {
  if (!isLive || !(await myId())) return null;
  return rows(await (await db()).from('subscriptions').select('price, currency, renews_on, cancelled_at').maybeSingle());
}
