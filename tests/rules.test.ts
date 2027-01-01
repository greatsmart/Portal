// Checks who can see and change what. Needs the local database: pnpm exec supabase start
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { before, test } from 'node:test';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const env = JSON.parse(execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
assert.match(env.API_URL, /127\.0\.0\.1|localhost/, 'these tests only run against a local database');
const open = (key: string = env.ANON_KEY) => createClient(env.API_URL, key, { auth: { persistSession: false } });
const sql = (query: string) => execFileSync('psql', [env.DB_URL, '-qtAc', query], { encoding: 'utf8' }).trim();

type Someone = { id: string; db: SupabaseClient };
async function join(name: string): Promise<Someone> {
  const db = open();
  const { data, error } = await db.auth.signUp({
    email: `${crypto.randomUUID()}@example.com`, password: 'a-long-password', options: { data: { name, age: 'adult' } },
  });
  assert.ifError(error);
  return { id: data.user!.id, db };
}
/** The code an authenticator app would show. */
function codeFor(secret: string) {
  const bits = [...secret].map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join('');
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const step = Buffer.alloc(8);
  step.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hash = createHmac('sha1', key).update(step).digest();
  return String((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
async function useTwoStep(who: Someone) {
  const { data, error } = await who.db.auth.mfa.enroll({ factorType: 'totp' });
  assert.ifError(error);
  assert.ifError((await who.db.auth.mfa.challengeAndVerify({ factorId: data!.id, code: codeFor(data!.totp.secret) })).error);
}
const home = { category: 'homes_rent', title: 'Two-bedroom flat', description: 'A quiet flat with water and light.', price: 900000, price_unit: 'year', area: 'Woji', city: 'Port Harcourt', country: 'NG', currency: 'NGN' };

let seller: Someone, buyer: Someone, stranger: Someone, team: Someone;
const guest = open();
before(async () => {
  [seller, buyer, stranger, team] = await Promise.all(['Seller', 'Buyer', 'Stranger', 'Team'].map(join));
  sql(`insert into private.admins values ('${team.id}')`);
  await useTwoStep(team);
  // A crowd, for the limits that count people.
  sql(`insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data)
    select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', id || '@example.com', '{"name":"Someone","age":"adult"}' from (select gen_random_uuid() id from generate_series(1, 45)) x`);
});
const post = async (who = seller, extra = {}) => {
  const { data, error } = await who.db.from('listings').insert({ ...home, ...extra }).select('id').single();
  assert.ifError(error);
  return data!.id as string;
};
/** Both people write, agree and finish a deal. */
async function talk(a: Someone, b: Someone) {
  const chat = (await a.db.rpc('open_conversation', { other: b.id })).data as string;
  assert.ifError((await a.db.from('messages').insert({ conversation_id: chat, body: 'Is it free?' })).error);
  assert.ifError((await b.db.from('messages').insert({ conversation_id: chat, body: 'Yes it is.' })).error);
}
const offer = (other: Someone, extra = {}) => ({ other: other.id, i_sell: true, listing: null, title: 'Tiling job', amount: 50000, currency: 'NGN', terms: '', starts_at: null, ...extra });
const answer = (who: Someone, id: string, say: string) => who.db.rpc('answer_deal', { deal: id, answer: say });
async function deal(from: Someone, to: Someone) {
  const { data, error } = await from.db.rpc('propose_deal', offer(to));
  assert.ifError(error);
  assert.ifError((await answer(to, data, 'accept')).error);
  assert.ifError((await answer(to, data, 'done')).error);
  return data as string;
}
const refused = (result: { error: unknown; data?: unknown }) =>
  assert.ok(result.error || (Array.isArray(result.data) && result.data.length === 0), 'should have been refused');

test('joining creates a profile, and nobody can give themselves a badge', async () => {
  const { data } = await guest.from('profiles').select('name, is_checked').eq('id', seller.id).single();
  assert.deepEqual(data, { name: 'Seller', is_checked: false });
  refused(await seller.db.from('profiles').update({ is_checked: true }).eq('id', seller.id).select('id'));
  refused(await seller.db.from('profiles').update({ name: 'Hacked' }).eq('id', buyer.id).select('id'));
});

test('guests can read listings but not write anything', async () => {
  const id = await post();
  assert.equal((await guest.from('listings').select('id').eq('id', id)).data?.length, 1);
  refused(await guest.from('listings').insert(home).select('id'));
  for (const table of ['conversations', 'messages', 'reports', 'follows', 'blocks', 'check_requests', 'conversation_reads']) {
    refused(await guest.from(table).select('*'));
  }
  refused(await guest.rpc('delete_my_account'));
});

test('sellers control only their own listings, and never the papers mark', async () => {
  const id = await post();
  refused(await buyer.db.from('listings').update({ title: 'Changed title' }).eq('id', id).select('id'));
  refused(await buyer.db.from('listings').delete().eq('id', id).select('id'));
  refused(await buyer.db.from('listings').insert({ ...home, seller_id: seller.id }).select('id'));
  refused(await seller.db.from('listings').update({ papers_checked: true }).eq('id', id).select('id'));
  refused(await seller.db.from('listings').insert({ ...home, photos: [`${buyer.id}/a.webp`] }).select('id'));
  refused(await seller.db.from('listings').update({ status: 'hidden' }).eq('id', id).select('id'));
});

test('the team can hide a listing, and the seller cannot bring it back', async () => {
  const id = await post();
  refused(await seller.db.rpc('team_action', { action: 'hide_listing', target: id, yes: true }));
  assert.ifError((await team.db.rpc('team_action', { action: 'check_papers', target: id, yes: true })).error);
  await seller.db.from('listings').update({ price: 800000 }).eq('id', id);
  assert.equal(sql(`select papers_checked from listings where id='${id}'`), 't');
  await seller.db.from('listings').update({ title: 'Another flat entirely' }).eq('id', id);
  assert.equal(sql(`select papers_checked from listings where id='${id}'`), 'f');
  assert.ifError((await team.db.rpc('team_action', { action: 'hide_listing', target: id, yes: true })).error);
  refused(await guest.from('listings').select('id').eq('id', id));
  refused(await seller.db.from('listings').update({ status: 'active' }).eq('id', id).select('id'));
});

test('only the two people in a conversation can read it, and reviews need a finished deal', async () => {
  const { data: chat, error } = await buyer.db.rpc('open_conversation', { other: seller.id });
  assert.ifError(error);
  assert.equal((await seller.db.rpc('open_conversation', { other: buyer.id })).data, chat);
  assert.ifError((await buyer.db.from('messages').insert({ conversation_id: chat, body: 'Is it free?' })).error);
  const review = { seller_id: seller.id, rating: 5, body: 'Very easy to deal with.' };
  assert.ifError((await seller.db.from('messages').insert({ conversation_id: chat, body: 'Yes it is.' })).error);
  assert.equal((await buyer.db.from('messages').select('body').eq('conversation_id', chat)).data?.length, 2);

  refused(await stranger.db.from('messages').select('body').eq('conversation_id', chat));
  refused(await stranger.db.from('messages').insert({ conversation_id: chat, body: 'Hello' }).select('id'));
  refused(await buyer.db.from('messages').insert({ conversation_id: chat, body: 'Fake', sender_id: seller.id }).select('id'));
  refused(await stranger.db.from('conversation_reads').insert({ conversation_id: chat, user_id: stranger.id }).select());
  refused(await stranger.db.from('conversations').insert({ low_id: [buyer.id, seller.id].sort()[0], high_id: [buyer.id, seller.id].sort()[1] }).select());

  refused(await buyer.db.from('reviews').insert(review).select('id'));
  await deal(seller, buyer);
  refused(await stranger.db.from('reviews').insert(review).select('id'));
  assert.ifError((await buyer.db.from('reviews').insert(review)).error);
  refused(await buyer.db.from('reviews').insert(review).select('id'));
  assert.deepEqual((await guest.from('seller_ratings').select('average, total').eq('seller_id', seller.id).single()).data, { average: 5, total: 1 });

  assert.ifError((await seller.db.from('blocks').insert({ blocked_id: buyer.id })).error);
  refused(await buyer.db.from('messages').insert({ conversation_id: chat, body: 'Hello again' }).select('id'));
  refused(await buyer.db.from('blocks').select('*'));
});

test('reports are seen by the team and their author only', async () => {
  const id = await post();
  assert.ifError((await buyer.db.from('reports').insert({ listing_id: id, reason: 'scam' })).error);
  refused(await seller.db.from('reports').select('id').eq('listing_id', id));
  assert.equal((await team.db.from('reports').select('id').eq('listing_id', id)).data?.length, 1);
});

test('photos go only into your own folder', async () => {
  const file = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' });
  assert.ifError((await seller.db.storage.from('photos').upload(`${seller.id}/a.webp`, file)).error);
  assert.ok((await buyer.db.storage.from('photos').upload(`${seller.id}/b.webp`, file)).error);
  assert.ok((await seller.db.storage.from('photos').upload(`${seller.id}/a.html`, new Blob(['<b>'], { type: 'text/html' }))).error);
  await buyer.db.storage.from('photos').remove([`${seller.id}/a.webp`]);
  assert.equal((await seller.db.storage.from('photos').list(seller.id)).data?.length, 1);
});

test('posting has a daily limit', async () => {
  for (let i = 0; i < 20; i++) await post(stranger);
  const { error } = await stranger.db.from('listings').insert(home);
  assert.equal(error?.hint, 'too_many');
});

test('deleting an account removes the person and their posts', async () => {
  const leaver = await join('Leaver');
  const id = await post(leaver);
  assert.ifError((await leaver.db.rpc('delete_my_account')).error);
  assert.equal(sql(`select count(*) from auth.users where id='${leaver.id}'`), '0');
  assert.equal((await guest.from('listings').select('id').eq('id', id)).data?.length, 0);
});

const postOf = (column: 'listing_id' | 'request_id', id: string) => sql(`select id from posts where ${column}='${id}'`);
const update = async (who: Someone, body = 'Finished a tiling job today.') => {
  const { data, error } = await who.db.from('posts').insert({ body }).select('id').single();
  assert.ifError(error);
  return data!.id as string;
};

test('a listing joins the feed by itself and leaves it when hidden', async () => {
  const id = await post();
  const feed = postOf('listing_id', id);
  assert.equal((await guest.from('posts').select('kind, status').eq('id', feed).single()).data?.status, 'live');
  refused(await seller.db.from('posts').delete().eq('id', feed).select('id'));
  await seller.db.from('listings').update({ status: 'taken' }).eq('id', id);
  assert.equal(sql(`select status from posts where id='${feed}'`), 'done');
  await team.db.rpc('team_action', { action: 'hide_listing', target: id, yes: true });
  refused(await guest.from('posts').select('id').eq('id', feed));
  refused(await buyer.db.from('likes').insert({ post_id: feed }).select());
  refused(await buyer.db.from('comments').insert({ post_id: feed, body: 'Hello' }).select());
});

test('people post updates only as themselves, and cannot set their own counts', async () => {
  const id = await update(seller);
  refused(await buyer.db.from('posts').insert({ body: 'Fake', author_id: seller.id }).select('id'));
  refused(await buyer.db.from('posts').insert({ body: 'Popular', likes: 999 }).select('id'));
  refused(await buyer.db.from('posts').insert({ body: 'Photo', photos: [`${seller.id}/a.webp`] }).select('id'));
  refused(await buyer.db.from('posts').insert({ body: '  ' }).select('id'));
  refused(await seller.db.from('posts').update({ likes: 999 }).eq('id', id).select('id'));
  refused(await seller.db.from('profiles').update({ followers: 999 }).eq('id', seller.id).select('id'));
  refused(await buyer.db.from('posts').delete().eq('id', id).select('id'));
  refused(await guest.from('posts').insert({ body: 'Guest' }).select('id'));
  assert.equal((await seller.db.from('posts').delete().eq('id', id).select('id')).data?.length, 1);
});

test('likes, comments and follows are counted once and alert only the other person', async () => {
  const author = await join('Author');
  const fan = await join('Fan');
  const id = await update(author);
  const numbers = () => sql(`select likes || ',' || comments from posts where id='${id}'`);
  assert.ifError((await fan.db.from('likes').insert({ post_id: id })).error);
  refused(await fan.db.from('likes').insert({ post_id: id }).select());
  refused(await fan.db.from('likes').insert({ post_id: id, user_id: stranger.id }).select());
  assert.ifError((await author.db.from('likes').insert({ post_id: id })).error);
  assert.ifError((await fan.db.from('comments').insert({ post_id: id, body: 'Clean work.' })).error);
  assert.equal(numbers(), '2,1');
  assert.ifError((await fan.db.from('likes').delete().eq('post_id', id)).error);
  assert.equal(numbers(), '1,1');
  assert.ifError((await fan.db.from('likes').insert({ post_id: id })).error);
  assert.ifError((await fan.db.from('follows').insert({ seller_id: author.id })).error);
  assert.equal(sql(`select followers from profiles where id='${author.id}'`), '1');

  const { data } = await author.db.from('alerts').select('kind, actor_id');
  assert.deepEqual(data?.map((a) => a.kind).sort(), ['comment', 'follow', 'like']);
  assert.ok(data?.every((a) => a.actor_id === fan.id));
  assert.equal((await fan.db.from('alerts').select('id')).data?.length, 0);
  refused(await guest.from('alerts').select('id'));
  refused(await author.db.from('alerts').insert({ user_id: fan.id, actor_id: author.id, kind: 'like' }).select());
  refused(await fan.db.from('alerts').update({ seen: true }).eq('user_id', author.id).select());
  assert.equal((await author.db.from('alerts').update({ seen: true }).eq('seen', false).select('id')).data?.length, 3);

  assert.ifError((await fan.db.rpc('delete_my_account')).error);
  assert.equal(numbers(), '1,0');
  assert.equal(sql(`select followers from profiles where id='${author.id}'`), '0');
});

test('likes and saves are private, and comments can be removed by their writer or the post owner', async () => {
  const id = await update(seller);
  const writer = await join('Writer');
  assert.ifError((await writer.db.from('saves').insert({ post_id: id })).error);
  assert.ifError((await writer.db.from('likes').insert({ post_id: id })).error);
  for (const table of ['saves', 'likes']) {
    refused(await seller.db.from(table).select('*').eq('user_id', writer.id));
    refused(await guest.from(table).select('*'));
  }
  const comment = async () => (await writer.db.from('comments').insert({ post_id: id, body: 'How much?' }).select('id').single()).data!.id;
  const [first, second] = [await comment(), await comment()];
  assert.equal((await guest.from('comments').select('id').eq('post_id', id)).data?.length, 2);
  refused(await stranger.db.from('comments').delete().eq('id', first).select('id'));
  refused(await writer.db.from('comments').update({ body: 'Changed' }).eq('id', first).select('id'));
  assert.equal((await writer.db.from('comments').delete().eq('id', first).select('id')).data?.length, 1);
  assert.equal((await seller.db.from('comments').delete().eq('id', second).select('id')).data?.length, 1);
});

test('blocked people cannot like or comment', async () => {
  const blocked = await join('Blocked');
  const id = await update(seller);
  assert.ifError((await seller.db.from('blocks').insert({ blocked_id: blocked.id })).error);
  refused(await blocked.db.from('likes').insert({ post_id: id }).select());
  refused(await blocked.db.from('comments').insert({ post_id: id, body: 'Hello' }).select());
});

test('updates and comments can be reported, and the team can take them down', async () => {
  const id = await update(seller);
  const { data } = await buyer.db.from('posts').insert({ body: 'Mine' }).select('id').single();
  const comment = (await stranger.db.from('comments').insert({ post_id: data!.id, body: 'Spam' }).select('id').single()).data!.id;
  assert.ifError((await buyer.db.from('reports').insert({ post_id: id, reason: 'scam' })).error);
  assert.ifError((await buyer.db.from('reports').insert({ comment_id: comment, reason: 'scam' })).error);
  refused(await buyer.db.from('reports').insert({ post_id: id, comment_id: comment, reason: 'scam' }).select('id'));
  refused(await buyer.db.rpc('team_action', { action: 'remove_comment', target: comment, yes: true }));
  assert.ifError((await team.db.rpc('team_action', { action: 'remove_comment', target: comment, yes: true })).error);
  assert.equal(sql(`select count(*) from comments where id='${comment}'`), '0');
  assert.ifError((await team.db.rpc('team_action', { action: 'hide_post', target: id, yes: true })).error);
  refused(await guest.from('posts').select('id').eq('id', id));
});

test('a profile photo must come from your own folder', async () => {
  assert.ifError((await seller.db.from('profiles').update({ avatar: `${seller.id}/me.webp` }).eq('id', seller.id)).error);
  refused(await seller.db.from('profiles').update({ avatar: `${buyer.id}/me.webp` }).eq('id', seller.id).select('id'));
});

test('reels use your own files, and tag only your own listing', async () => {
  const mine = { video: `${seller.id}/a.mp4`, poster: `${seller.id}/a.webp`, body: 'A tour' };
  const id = await post();
  assert.ifError((await seller.db.from('posts').insert({ ...mine, tagged_id: id })).error);
  refused(await buyer.db.from('posts').insert(mine));
  refused(await buyer.db.from('posts').insert({ video: `${buyer.id}/a.mp4`, poster: `${buyer.id}/a.webp`, tagged_id: id }));
  refused(await seller.db.from('posts').insert({ video: mine.video }));
  refused(await seller.db.from('posts').insert({ ...mine, takes: 50 }));
  const file = new Blob(['x'], { type: 'video/mp4' });
  assert.ifError((await seller.db.storage.from('videos').upload(`${seller.id}/${crypto.randomUUID()}.mp4`, file)).error);
  refused(await seller.db.storage.from('videos').upload(`${buyer.id}/${crypto.randomUUID()}.mp4`, file));
  refused(await seller.db.storage.from('videos').upload(`${seller.id}/a.html`, new Blob(['x'], { type: 'text/html' })));
  assert.ok(await post(seller, { category: 'roommates' }));
});

test('votes are private, count once and can change', async () => {
  const voter = await join('Voter');
  const { data } = await seller.db.from('posts').insert({ video: `${seller.id}/b.mp4`, poster: `${seller.id}/b.webp` }).select('id').single();
  const id = data!.id as string;
  const counts = () => sql(`select takes || ' ' || runs from posts where id='${id}'`);
  assert.ifError((await voter.db.from('votes').insert({ post_id: id, take: true })).error);
  refused(await voter.db.from('votes').insert({ post_id: id, take: true }));
  assert.equal(counts(), '1 0');
  assert.ifError((await voter.db.from('votes').update({ take: false }).eq('post_id', id)).error);
  assert.equal(counts(), '0 1');
  refused(await voter.db.from('votes').insert({ post_id: id, take: true, user_id: stranger.id }));
  refused(await guest.from('votes').insert({ post_id: id, take: true }));
  assert.equal((await seller.db.from('votes').select('*').eq('post_id', id)).data?.length, 0);
  const [author, leaver] = await Promise.all(['Author', 'Leaver'].map(join));
  const own = await author.db.from('posts').insert({ video: `${author.id}/c.mp4`, poster: `${author.id}/c.webp` }).select('id').single();
  await author.db.from('blocks').insert({ blocked_id: leaver.id });
  refused(await leaver.db.from('votes').insert({ post_id: own.data!.id, take: true }));
  assert.ifError((await leaver.db.from('votes').insert({ post_id: id, take: true })).error);
  assert.equal(counts(), '1 1');
  assert.ifError((await leaver.db.rpc('delete_my_account')).error);
  assert.equal(counts(), '0 1');
  assert.equal(sql(`select count(*) from auth.audit_log_entries where payload::text like '%${leaver.id}%'`), '0');
});

test('tagging tells the person once, unless one has blocked the other', async () => {
  const [writer, friend, wary] = await Promise.all(['Writer', 'Friend', 'Wary'].map(join));
  const handle = (who: Someone) => sql(`select handle from profiles where id='${who.id}'`);
  await wary.db.from('blocks').insert({ blocked_id: writer.id });
  const body = `Hi @${handle(friend)} and @${handle(friend).toUpperCase()}, also @${handle(wary)} and @${handle(writer)}`;
  const { data, error } = await writer.db.from('posts').insert({ body }).select('id').single();
  assert.ifError(error);
  const told = () => sql(`select count(*) from alerts where kind='mention' and actor_id='${writer.id}'`);
  assert.equal(told(), '1');
  assert.equal((await friend.db.from('alerts').select('kind').eq('post_id', data!.id)).data?.[0]?.kind, 'mention');
  assert.ifError((await writer.db.from('comments').insert({ post_id: data!.id, body: `Come and see @${handle(friend)}` })).error);
  assert.equal(told(), '2');
});

test('gadgets have a condition from a fixed list', async () => {
  const laptop = { category: 'gadgets', title: 'Slim laptop', price_unit: 'total', price: 380000 };
  const id = await post(seller, { ...laptop, condition: 'foreign_used' });
  assert.equal((await guest.from('listings').select('condition').eq('id', id).single()).data?.condition, 'foreign_used');
  refused(await seller.db.from('listings').insert({ ...home, ...laptop, condition: 'like new' }).select('id'));
  await post(seller, { category: 'gadget_repair', title: 'Screen repairs', price_unit: 'job', price: 8000 });
});

test('phone numbers are hidden, and members can open only so many a day', async () => {
  const [owner, collector] = await Promise.all(['Phone owner', 'Collector'].map(join));
  assert.ifError((await owner.db.from('profiles').update({ phone: '+2348031234567' }).eq('id', owner.id)).error);
  refused(await guest.from('profiles').select('phone').eq('id', owner.id));
  refused(await collector.db.from('profiles').select('phone').eq('id', owner.id));
  refused(await collector.db.from('profiles').select('id').like('phone', '+234%'));
  refused(await guest.rpc('phone_of', { person: owner.id }));
  assert.equal((await guest.from('profiles').select('has_phone').eq('id', owner.id).single()).data?.has_phone, true);
  assert.equal((await collector.db.rpc('phone_of', { person: owner.id })).data, '+2348031234567');
  sql(`insert into private.phone_views (viewer_id, person_id) select '${collector.id}', id from public.profiles where id not in ('${collector.id}', '${owner.id}', '${seller.id}') limit 39`);
  const views = Number(sql(`select count(*) from private.phone_views where viewer_id = '${collector.id}'`));
  assert.equal(views, 40, 'the test needs 41 people in the database');
  assert.equal((await collector.db.rpc('phone_of', { person: seller.id })).error?.hint, 'too_many');
  assert.equal((await collector.db.rpc('phone_of', { person: owner.id })).data, '+2348031234567', 'one already opened still opens');
  await owner.db.from('blocks').insert({ blocked_id: collector.id });
  refused(await collector.db.rpc('phone_of', { person: owner.id }));
});

test('team tools need the two-step code', async () => {
  const helper = await join('Helper');
  sql(`insert into private.admins values ('${helper.id}')`);
  const id = await post();
  assert.equal((await helper.db.rpc('my_account').single<{ team: string }>()).data?.team, 'needs_code');
  refused(await helper.db.rpc('team_action', { action: 'hide_listing', target: id, yes: true }));
  await useTwoStep(helper);
  assert.equal((await helper.db.rpc('my_account').single<{ team: string }>()).data?.team, 'yes');
  assert.ifError((await helper.db.rpc('team_action', { action: 'hide_listing', target: id, yes: true })).error);
  assert.equal(sql(`select count(*) from private.team_log where target = '${id}'`), '1');
  refused(await helper.db.from('team_log').select('*'));
});

test('a password alone gets nowhere when two-step sign-in is on', async () => {
  const email = `two-${crypto.randomUUID()}@example.com`;
  const db = open();
  const { data } = await db.auth.signUp({ email, password: 'a-long-password', options: { data: { name: 'Two step', age: 'adult' } } });
  const me = { id: data.user!.id, db };
  const id = await post(me);
  await useTwoStep(me);
  assert.ifError((await db.from('listings').update({ price: 1000 }).eq('id', id)).error);
  const thief = open();
  assert.ifError((await thief.auth.signInWithPassword({ email, password: 'a-long-password' })).error);
  refused(await thief.from('listings').insert(home).select('id'));
  refused(await thief.from('listings').update({ price: 1 }).eq('id', id).select('id'));
  refused(await thief.from('conversations').select('id'));
  refused(await thief.rpc('delete_my_account'));
  assert.equal((await thief.rpc('my_account').single<{ ready: boolean }>()).data?.ready, false);
});

test('signing out ends a copied sign-in at once', async () => {
  const me = await join('Copied');
  const token = (await me.db.auth.getSession()).data.session!.access_token;
  const copy = createClient(env.API_URL, env.ANON_KEY, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  assert.ifError((await copy.from('posts').insert({ body: 'Still signed in' }).select('id')).error);
  await me.db.auth.signOut();
  refused(await copy.from('posts').insert({ body: 'Signed out' }).select('id'));
});

test('a closed account cannot act and disappears from Portal', async () => {
  const cheat = await join('Cheat');
  const id = await post(cheat);
  refused(await seller.db.rpc('team_action', { action: 'close_account', target: cheat.id, yes: true }));
  assert.ifError((await team.db.rpc('team_action', { action: 'close_account', target: cheat.id, yes: true })).error);
  refused(await guest.from('listings').select('id').eq('id', id));
  refused(await guest.from('posts').select('id').eq('author_id', cheat.id));
  refused(await cheat.db.from('listings').insert(home).select('id'));
  refused(await cheat.db.from('posts').insert({ body: 'Hello again' }).select('id'));
  refused(await cheat.db.from('profiles').update({ closed: false }).eq('id', cheat.id).select('id'));
  refused(await cheat.db.storage.from('photos').upload(`${cheat.id}/x.png`, new Blob(['x'], { type: 'image/png' })));
  assert.ifError((await team.db.rpc('team_action', { action: 'close_account', target: cheat.id, yes: false })).error);
  assert.equal((await guest.from('listings').select('id').eq('id', id)).data?.length, 1);
});

test('nobody can dress up as Portal or fake a badge', async () => {
  const me = await join('Honest Ada');
  for (const name of ['Portal', 'P0rtal Support', 'Portal Team', 'Ada ✓', 'Ada ✅', 'Аda Homes', 'Ada\u200B', 'Support']) {
    assert.equal((await me.db.from('profiles').update({ name }).eq('id', me.id)).error?.hint, 'reserved_name', name);
  }
  for (const handle of ['portal-help', 'p0rtal', 'admin', 'support']) {
    assert.equal((await me.db.from('profiles').update({ handle }).eq('id', me.id)).error?.hint, 'reserved_name', handle);
  }
  for (const name of ['Ada & Sons', 'Ọlá Ẹniọlá', 'Port Harcourt Cars', 'Ada 🎉']) {
    assert.ifError((await me.db.from('profiles').update({ name }).eq('id', me.id)).error);
  }
  const fake = await join('Portal Official ✓');
  assert.equal(sql(`select name from profiles where id = '${fake.id}'`), 'New member');
  await team.db.rpc('team_action', { action: 'check_seller', target: me.id, yes: true });
  await me.db.from('profiles').update({ about: 'Same name' }).eq('id', me.id);
  assert.equal(sql(`select is_checked from profiles where id = '${me.id}'`), 't');
  await me.db.from('profiles').update({ name: 'Somebody Famous' }).eq('id', me.id);
  assert.equal(sql(`select is_checked from profiles where id = '${me.id}'`), 'f');
});

test('deleting and posting again does not get around the daily limit', async () => {
  const me = await join('Flooder');
  const { data } = await me.db.from('listings').insert(Array(20).fill(home)).select('id');
  assert.equal(data?.length, 20);
  await me.db.from('listings').delete().eq('seller_id', me.id);
  refused(await me.db.from('listings').insert(home).select('id'));
});

test('one person cannot start chats with everyone', async () => {
  const me = await join('Chatty');
  const people = sql(`select id from profiles where id not in ('${me.id}', '${buyer.id}') order by created_at desc limit 26`).split('\n');
  assert.equal(people.length, 26);
  const results = [];
  for (const other of people) results.push(await me.db.rpc('open_conversation', { other }));
  assert.ok(results.slice(0, 25).every((r) => !r.error), JSON.stringify(results.find((r) => r.error)?.error));
  refused(results[25]);
  assert.ifError((await me.db.rpc('open_conversation', { other: people[0] })).error);
});

test('blocking ends following both ways, and stops it coming back', async () => {
  const [a, b] = await Promise.all(['Blocker', 'Follower'].map(join));
  await b.db.from('follows').insert({ seller_id: a.id });
  await a.db.from('follows').insert({ seller_id: b.id });
  assert.ifError((await a.db.from('blocks').insert({ blocked_id: b.id })).error);
  assert.equal(sql(`select count(*) from follows where '${a.id}' in (follower_id, seller_id)`), '0');
  refused(await b.db.from('follows').insert({ seller_id: a.id }).select('*'));
});

test('an upload ticket works once, in your own folder only', async () => {
  const mine = await buyer.db.storage.from('photos').createSignedUploadUrl(`${buyer.id}/ticket.png`);
  assert.ifError(mine.error);
  const file = new Blob(['x'], { type: 'image/png' });
  assert.ifError((await guest.storage.from('photos').uploadToSignedUrl(mine.data!.path, mine.data!.token, file)).error);
  assert.ok((await guest.storage.from('photos').uploadToSignedUrl(mine.data!.path, mine.data!.token, file)).error);
  assert.ok((await buyer.db.storage.from('photos').createSignedUploadUrl(`${seller.id}/ticket.png`)).error);
});

test('Navon answers members only, 20 questions a day', async () => {
  refused(await guest.rpc('ask_navon'));
  const me = await join('Curious');
  const answers = (await Promise.all(Array.from({ length: 22 }, () => me.db.rpc('ask_navon')))).map((r) => r.data);
  assert.deepEqual([answers.filter((a) => a === 'ok').length, answers.filter((a) => a === 'mine').length], [20, 2]);
  assert.equal((await buyer.db.rpc('ask_navon')).data, 'ok');
  sql(`update private.navon_use set used = 300 where user_id = '${me.id}'`);
  assert.equal((await buyer.db.rpc('ask_navon')).data, 'site');
  sql('delete from private.navon_use');
});

test('a listing says where it is, and only lessons and online work can be everywhere', async () => {
  const { city: _, ...nowhere } = home;
  refused(await seller.db.from('listings').insert(nowhere).select('id'));
  refused(await seller.db.from('listings').insert({ ...home, country: 'Nigeria' }).select('id'));
  refused(await seller.db.from('listings').insert({ ...home, currency: 'naira' }).select('id'));
  refused(await seller.db.from('listings').insert({ ...home, remote: true }).select('id'));
  const id = await post(seller, { category: 'tutors', title: 'Maths lessons', price_unit: 'hour', remote: true, city: 'Bogotá', country: 'CO', currency: 'COP', area: '' });
  assert.equal((await guest.from('listings').select('city_key').eq('id', id).single()).data?.city_key, 'bogota');
  const near = await guest.from('listings').select('id, seller:profiles!listings_seller_id_fkey(standing)').or('remote.is.true,and(country.eq.GH,city_key.eq."accra",area.ilike."Osu")')
    .order('seller(standing)', { ascending: false }).eq('id', id);
  assert.equal(near.data?.length, 1, JSON.stringify(near.error));
});

test('a deal needs both people, and only the buyer can finish it', async () => {
  const [a, b, c] = await Promise.all(['Maker', 'Payer', 'Nosy'].map(join));
  refused(await a.db.rpc('propose_deal', offer(b)));
  await talk(b, a);
  refused(await a.db.rpc('propose_deal', offer(b, { listing: await post(seller) })));
  refused(await guest.rpc('propose_deal', offer(b)));
  const { data: id, error } = await a.db.rpc('propose_deal', offer(b));
  assert.ifError(error);
  assert.deepEqual((await b.db.from('alerts').select('kind, deal_id').eq('kind', 'deal')).data, [{ kind: 'deal', deal_id: id }]);
  refused(await answer(a, id, 'accept'));
  refused(await answer(c, id, 'accept'));
  refused(await answer(b, id, 'done'));
  assert.ifError((await answer(b, id, 'accept')).error);
  refused(await answer(a, id, 'done'));
  refused(await a.db.from('deals').update({ status: 'done' }).eq('id', id).select('id'));
  refused(await a.db.from('deals').update({ amount: 1 }).eq('id', id).select('id'));
  refused(await c.db.from('deals').select('id').eq('id', id));
  refused(await guest.from('deals').select('id'));
  refused(await b.db.from('reviews').insert({ seller_id: a.id, rating: 5, body: 'Not finished yet.' }).select('id'));
  assert.ifError((await answer(b, id, 'done')).error);
  refused(await answer(b, id, 'cancel'));
  assert.ifError((await b.db.from('reviews').insert({ seller_id: a.id, rating: 5, body: 'Good and on time.' })).error);
  assert.ifError((await a.db.from('reviews').insert({ seller_id: b.id, rating: 5, body: 'Paid when agreed.' })).error);
  refused(await c.db.from('reviews').insert({ seller_id: a.id, rating: 1, body: 'Never met them.' }).select('id'));
  const { data } = await guest.from('profiles').select('deals_done, standing').eq('id', a.id).single();
  assert.equal(data?.deals_done, 1);
  assert.ok(data!.standing > 35);
  refused(await a.db.from('profiles').update({ standing: 100 }).eq('id', a.id).select('id'));
  refused(await a.db.from('profiles').update({ deals_done: 100 }).eq('id', a.id).select('id'));
});

test('slow answers count while they wait', async () => {
  const slow = await join('Slow');
  for (const name of ['One', 'Two', 'Three']) {
    const who = await join(name);
    const chat = (await who.db.rpc('open_conversation', { other: slow.id })).data;
    await who.db.from('messages').insert({ conversation_id: chat, body: 'Hello?' });
  }
  sql(`update messages set created_at = now() - interval '3 days' where conversation_id in (select id from conversations where '${slow.id}' in (low_id, high_id))`);
  sql(`select private.refresh_standing('${slow.id}')`);
  assert.equal((await guest.from('profiles').select('reply_minutes').eq('id', slow.id).single()).data?.reply_minutes, 4320);
});

test('saved searches are private and alert only for real matches', async () => {
  const [looker, maker, wary] = await Promise.all(['Looker', 'Maker', 'Wary'].map(join));
  const search = { categories: ['homes_rent'], country: 'GH', city: 'accra', currency: 'GHS', max_price: 1000 };
  for (const who of [looker, wary]) assert.ifError((await who.db.from('saved_searches').insert(search)).error);
  await wary.db.from('blocks').insert({ blocked_id: maker.id });
  refused(await looker.db.from('saved_searches').insert({ ...search, city: 'Accra' }).select('id'));
  refused(await looker.db.from('saved_searches').insert({}).select('id'));
  refused(await looker.db.from('saved_searches').insert({ words: 'flat', max_price: 5 }).select('id'));
  refused(await maker.db.from('saved_searches').select('id'));
  refused(await guest.from('saved_searches').select('id'));
  const flat = { country: 'GH', city: 'Accra', currency: 'GHS', price: 900, area: 'Osu' };
  const found = async () => (await looker.db.from('alerts').select('post_id').eq('kind', 'match')).data!.length;
  await post(maker, { ...flat, city: 'Kumasi' });
  await post(maker, { ...flat, currency: 'USD' });
  await post(maker, { ...flat, category: 'homes_sale' });
  const dear = await post(maker, { ...flat, price: 1500 });
  assert.equal(await found(), 0);
  await post(maker, flat);
  assert.equal(await found(), 1);
  assert.ifError((await maker.db.from('listings').update({ price: 950 }).eq('id', dear)).error);
  assert.equal(await found(), 2, 'a lower price is news');
  await maker.db.from('listings').update({ price: 940 }).eq('id', dear);
  assert.equal(await found(), 2, 'but only once');
  assert.equal((await wary.db.from('alerts').select('id')).data?.length, 0);
  assert.ifError((await looker.db.from('saved_searches').insert(Array.from({ length: 19 }, (_, i) => ({ words: `boat ${i}` })))).error);
  assert.equal((await looker.db.from('saved_searches').insert({ words: 'one more' })).error?.hint, 'too_many_searches');
});

test('sellers see how their week went, and nobody else does', async () => {
  const [shop, fan] = await Promise.all(['Shop', 'Fan'].map(join));
  const id = await post(shop);
  const see = (visitor: string, listing: string | null = id) => guest.rpc('note_visit', { seller: shop.id, listing, visitor: visitor.repeat(32) });
  for (const v of ['a', 'a', 'b', 'z']) assert.ifError((await see(v)).error);
  await see('a', null);
  await see('c', await post(seller));
  await shop.db.rpc('note_visit', { seller: shop.id, listing: id, visitor: 'd'.repeat(32) });
  await talk(fan, shop);
  const { data } = await shop.db.rpc('my_report');
  assert.equal(data.now.visitors, 2);
  assert.equal(data.now.writers, 1);
  assert.equal(data.listings[0].visitors, 2);
  refused(await guest.rpc('my_report'));
  refused(await shop.db.rpc('market_health'));
  await fan.db.rpc('check_in');
  assert.ifError((await team.db.rpc('market_health')).error);
});

test('daily emails go only to people who asked, once, and only through the server', async () => {
  const server = open(env.SERVICE_ROLE_KEY);
  // Earlier runs of these tests may have left some waiting.
  sql('delete from public.email_choices');
  const [reader, quiet, maker] = await Promise.all(['Reader', 'Quiet', 'Maker'].map(join));
  for (const who of [reader, quiet]) await who.db.from('saved_searches').insert({ words: 'accordion' });
  assert.ifError((await reader.db.from('email_choices').insert({ matches: true, weekly: true })).error);
  refused(await reader.db.from('email_choices').insert({ matches: true, user_id: quiet.id }).select('user_id'));
  await post(maker, { title: 'Red accordion lessons', category: 'tutors' });
  for (const name of ['take_match_emails', 'take_weekly_emails', 'daily_upkeep']) {
    refused(await reader.db.rpc(name));
    refused(await guest.rpc(name));
  }
  const first = await server.rpc('take_match_emails');
  assert.ifError(first.error);
  assert.deepEqual(first.data.map((m: { name: string }) => m.name), ['Reader']);
  assert.equal(first.data[0].items[0].title, 'Red accordion lessons');
  assert.equal((await server.rpc('take_match_emails')).data.length, 0);
  assert.equal((await server.rpc('take_weekly_emails')).data.length, 0, 'nothing on offer, so nothing to report');
  await post(reader);
  assert.equal((await server.rpc('take_weekly_emails')).data[0].report.listings.length, 1);
  assert.equal((await server.rpc('take_weekly_emails')).data.length, 0);
  assert.ifError((await server.rpc('daily_upkeep')).error);
});

test('a menu is open to everyone only while it is switched on, and only its owner changes it', async () => {
  const cook = await join('Cook');
  refused(await cook.db.from('menu_items').insert({ name: 'Soup', price: 500 }).select('id'));
  assert.ifError((await cook.db.from('menus').insert({ title: 'Cook’s place', currency: 'GHS' })).error);
  const { data } = await cook.db.from('menu_items').insert({ name: 'Soup', price: 500 }).select('id').single();
  const seen = async () => (await guest.from('menu_items').select('id').eq('owner_id', cook.id)).data?.length;
  assert.equal(await seen(), 1);
  refused(await buyer.db.from('menu_items').update({ price: 1 }).eq('id', data!.id).select('id'));
  refused(await buyer.db.from('menu_items').insert({ name: 'Fake', price: 1, owner_id: cook.id }).select('id'));
  refused(await buyer.db.from('menus').update({ title: 'Mine now' }).eq('owner_id', cook.id).select('owner_id'));
  await cook.db.from('menus').update({ is_open: false }).eq('owner_id', cook.id);
  assert.equal(await seen(), 0);
  assert.equal((await cook.db.from('menu_items').select('id').eq('owner_id', cook.id)).data?.length, 1);
  await cook.db.from('menus').update({ is_open: true }).eq('owner_id', cook.id);
  await team.db.rpc('team_action', { action: 'close_account', target: cook.id, yes: true });
  assert.equal(await seen(), 0);
});

// Age, emails and sending twice -----------------------------------------------------------------

const signUp = (data: Record<string, string>) => {
  const email = `${crypto.randomUUID()}@example.com`;
  return open().auth.signUp({ email, password: 'a-long-password', options: { data } }).then((result) => ({ ...result, email }));
};
const monthIn = (years: number, months = 0) => { const now = new Date(); return new Date(Date.UTC(now.getUTCFullYear() + years, now.getUTCMonth() + months, 1)).toISOString().slice(0, 10); };

test('nobody under 13 can join, and nothing about them is kept', async () => {
  for (const data of [{ name: 'Kid' }, { name: 'Kid', age: '' }, { name: 'Kid', age: '2014-05-17' }, { name: 'Kid', age: monthIn(6), guardian: 'yes' }, { name: 'Kid', age: monthIn(3) }]) {
    const { error, email } = await signUp(data as Record<string, string>);
    assert.ok(error, JSON.stringify(data));
    assert.equal(sql(`select (select count(*) from auth.users where email = '${email}') + (select count(*) from public.profiles where name = 'Kid')`), '0');
  }
});
test('a teenager can join with a guardian, and only the month they turn 18 is kept', async () => {
  const { data, error } = await signUp({ name: 'Teen', age: monthIn(3), guardian: 'yes' });
  assert.ifError(error);
  const id = data.user!.id;
  assert.equal(sql(`select adult_from from private.minors where user_id = '${id}'`), monthIn(3));
  assert.deepEqual(JSON.parse(sql(`select raw_user_meta_data - 'sub' - 'email' - 'email_verified' - 'phone_verified' from auth.users where id = '${id}'`)), { name: 'Teen' });
  assert.equal(sql(`select count(*) from private.minors where user_id = '${seller.id}'`), '0');
  const { data: account } = await seller.db.rpc('my_account').single();
  assert.equal((account as { minor: boolean }).minor, false);
});
test('the same form sent twice posts once', async () => {
  const me = await join('Twice');
  const id = crypto.randomUUID();
  assert.ifError((await me.db.from('listings').insert({ ...home, id })).error);
  assert.equal((await me.db.from('listings').insert({ ...home, id })).error?.code, '23505');
  const chat = (await me.db.rpc('open_conversation', { other: buyer.id })).data as string;
  const line = { conversation_id: chat, body: 'Hello once', key: crypto.randomUUID() };
  assert.ifError((await me.db.from('messages').insert(line)).error);
  assert.equal((await me.db.from('messages').insert(line)).error?.code, '23505');
});
test('only the server can stop emails from a link', async () => {
  assert.ifError((await buyer.db.from('email_choices').upsert({ matches: true, weekly: true })).error ?? null);
  refused(await stranger.db.rpc('stop_emails', { person: buyer.id, kind: 'matches' }));
  assert.ifError((await open(env.SERVICE_ROLE_KEY).rpc('stop_emails', { person: buyer.id, kind: 'matches' })).error);
  assert.equal(sql(`select matches::text || weekly::text from public.email_choices where user_id = '${buyer.id}'`), 'falsetrue');
});
test('every table has row security turned on', () => {
  assert.equal(sql(`select coalesce(string_agg(n.nspname || '.' || c.relname, ', '), '') from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'private') and c.relkind in ('r', 'p') and not c.relrowsecurity`), '');
});
test('people cancel their own plan and nobody else can start, read or cancel it', async () => {
  const [me, other] = await Promise.all([join('Payer'), join('Nosy')]);
  const mine = { user_id: me.id, price: 5000, currency: 'NGN', renews_on: '2030-01-01' };
  refused(await me.db.from('subscriptions').insert(mine).select());
  sql(`insert into public.subscriptions (user_id, price, currency, renews_on) values ('${me.id}', 5000, 'NGN', '2030-01-01')`);
  const now = { cancelled_at: new Date().toISOString() };
  assert.equal((await other.db.from('subscriptions').select('price')).data?.length, 0);
  refused(await other.db.from('subscriptions').update(now).eq('user_id', me.id).select('user_id'));
  refused(await me.db.from('subscriptions').update({ price: 1 }).eq('user_id', me.id).select('user_id'));
  assert.equal((await me.db.from('subscriptions').update(now).eq('user_id', me.id).select('user_id')).data?.length, 1);
  refused(await me.db.from('subscriptions').update({ cancelled_at: null }).eq('user_id', me.id).select('user_id'));
});
