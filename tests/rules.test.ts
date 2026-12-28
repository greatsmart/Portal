// Checks who can see and change what. Needs the local database: pnpm exec supabase start
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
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
    email: `${name}-${crypto.randomUUID()}@example.com`, password: 'a-long-password', options: { data: { name } },
  });
  assert.ifError(error);
  return { id: data.user!.id, db };
}
const home = { category: 'homes_rent', title: 'Two-bedroom flat', description: 'A quiet flat with water and light.', price: 900000, price_unit: 'year', area: 'Woji' };

let seller: Someone, buyer: Someone, stranger: Someone, team: Someone;
const guest = open();
before(async () => {
  [seller, buyer, stranger, team] = await Promise.all(['Seller', 'Buyer', 'Stranger', 'Team'].map(join));
  sql(`insert into private.admins values ('${team.id}')`);
});
const post = async (who = seller, extra = {}) => {
  const { data, error } = await who.db.from('listings').insert({ ...home, ...extra }).select('id').single();
  assert.ifError(error);
  return data!.id as string;
};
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

test('only the two people in a conversation can read it, and reviews need both to have written', async () => {
  const { data: chat, error } = await buyer.db.rpc('open_conversation', { other: seller.id });
  assert.ifError(error);
  assert.equal((await seller.db.rpc('open_conversation', { other: buyer.id })).data, chat);
  assert.ifError((await buyer.db.from('messages').insert({ conversation_id: chat, body: 'Is it free?' })).error);
  const review = { seller_id: seller.id, rating: 5, body: 'Very easy to deal with.' };
  refused(await buyer.db.from('reviews').insert(review).select('id'));
  assert.ifError((await seller.db.from('messages').insert({ conversation_id: chat, body: 'Yes it is.' })).error);
  assert.equal((await buyer.db.from('messages').select('body').eq('conversation_id', chat)).data?.length, 2);

  refused(await stranger.db.from('messages').select('body').eq('conversation_id', chat));
  refused(await stranger.db.from('messages').insert({ conversation_id: chat, body: 'Hello' }).select('id'));
  refused(await buyer.db.from('messages').insert({ conversation_id: chat, body: 'Fake', sender_id: seller.id }).select('id'));
  refused(await stranger.db.from('conversation_reads').insert({ conversation_id: chat, user_id: stranger.id }).select());
  refused(await stranger.db.from('conversations').insert({ low_id: [buyer.id, seller.id].sort()[0], high_id: [buyer.id, seller.id].sort()[1] }).select());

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
