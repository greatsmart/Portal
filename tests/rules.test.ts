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

const server = open(env.SERVICE_ROLE_KEY);
type Someone = { id: string; db: SupabaseClient; session: string };
/** What the site writes down when someone signs in or makes a deal. */
const visit = async (who: Someone, device: string = crypto.randomUUID(), ip = '102.89.1.1') =>
  assert.ifError((await server.rpc('note_session', { person: who.id, session: who.session, ip, device, agent: 'Test' })).error);
/** Someone new, with a proved phone number unless `phone` is false. */
async function join(name: string, phone: unknown = true): Promise<Someone> {
  const db = open();
  const { data, error } = await db.auth.signUp({
    email: `${crypto.randomUUID()}@example.com`, password: 'a-long-password', options: { data: { name, age: 'adult' } },
  });
  assert.ifError(error);
  const who = { id: data.user!.id, db, session: JSON.parse(atob(data.session!.access_token.split('.')[1])).session_id as string };
  if (phone !== false) sql(`insert into private.phone_claims (key, user_id) values (gen_random_uuid(), '${who.id}')`);
  await visit(who);
  return who;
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
  [seller, buyer, stranger, team] = await Promise.all(['Seller', 'Buyer', 'Stranger', 'Team'].map((name) => join(name)));
  sql(`insert into private.admins values ('${team.id}')`);
  await useTwoStep(team);
  // Most tests are about something else, so their listings show at once. The ones about checking switch it on.
  sql('update private.settings set listing_checks = false');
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
const offer = (other: Someone, extra = {}) => ({ other: other.id, i_sell: true, listing: null, title: 'Tiling job', amount: 50000, currency: 'NGN', terms: '', starts_at: null, key: crypto.randomUUID(), ...extra });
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

test('nobody writes to file storage directly, and waiting and identity files are private', async () => {
  const file = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' });
  for (const bucket of ['photos', 'videos', 'incoming', 'identity']) {
    assert.ok((await seller.db.storage.from(bucket).upload(`${seller.id}/a.webp`, file)).error, bucket);
    assert.ok((await seller.db.storage.from(bucket).createSignedUploadUrl(`${seller.id}/b.webp`)).error, bucket);
  }
  assert.ifError((await server.storage.from('photos').upload(`${seller.id}/a.webp`, file)).error);
  await buyer.db.storage.from('photos').remove([`${seller.id}/a.webp`]);
  assert.equal((await seller.db.storage.from('photos').list(seller.id)).data?.length, 1);
  assert.ifError((await server.storage.from('identity').upload(`${seller.id}/id.jpg`, new Blob(['x'], { type: 'image/jpeg' }))).error);
  for (const who of [guest, buyer.db, seller.db]) {
    assert.ok((await who.storage.from('identity').download(`${seller.id}/id.jpg`)).error);
    assert.ok((await who.storage.from('identity').createSignedUrl(`${seller.id}/id.jpg`, 60)).error);
  }
  assert.ok((await team.db.storage.from('identity').createSignedUrl(`${seller.id}/id.jpg`, 60)).data?.signedUrl);
  assert.equal((await fetch(`${env.API_URL}/storage/v1/object/public/identity/${seller.id}/id.jpg`)).ok, false);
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
  const [author, leaver] = await Promise.all(['Author', 'Leaver'].map((name) => join(name)));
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
  const [writer, friend, wary] = await Promise.all(['Writer', 'Friend', 'Wary'].map((name) => join(name)));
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
  const [owner, collector] = await Promise.all(['Phone owner', 'Collector'].map((name) => join(name)));
  refused(await owner.db.from('profiles').update({ phone: '+2348031234567' }).eq('id', owner.id).select('id'));
  sql(`update public.profiles set phone = '+2348031234567' where id = '${owner.id}'`);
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
  const me = await join('Two step');
  const { db } = me;
  sql(`update auth.users set email = '${email}' where id = '${me.id}'`);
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
  const [a, b] = await Promise.all(['Blocker', 'Follower'].map((name) => join(name)));
  await b.db.from('follows').insert({ seller_id: a.id });
  await a.db.from('follows').insert({ seller_id: b.id });
  assert.ifError((await a.db.from('blocks').insert({ blocked_id: b.id })).error);
  assert.equal(sql(`select count(*) from follows where '${a.id}' in (follower_id, seller_id)`), '0');
  refused(await b.db.from('follows').insert({ seller_id: a.id }).select('*'));
});

test('an upload ticket is given by the server, works once and is limited', async () => {
  const me = await join('Uploader');
  refused(await me.db.rpc('start_upload', { person: me.id, bucket: 'photos' }));
  const got = await Promise.all(Array.from({ length: 22 }, () => server.rpc('start_upload', { person: me.id, bucket: 'videos' })));
  assert.equal(got.filter((g) => g.data === true).length, 20);
  const { data } = await server.storage.from('incoming').createSignedUploadUrl(`${me.id}/ticket.png`);
  const put = () => fetch(`${env.API_URL}/storage/v1/object/upload/sign/incoming/${me.id}/ticket.png?token=${data!.token}`, { method: 'PUT', headers: { 'content-type': 'image/png' }, body: 'x' });
  assert.equal((await put()).ok, true, 'the browser needs no key to use a ticket');
  assert.equal((await put()).ok, false);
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
  const [a, b, c] = await Promise.all(['Maker', 'Payer', 'Nosy'].map((name) => join(name)));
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
  const [looker, maker, wary] = await Promise.all(['Looker', 'Maker', 'Wary'].map((name) => join(name)));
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
  const [shop, fan] = await Promise.all(['Shop', 'Fan'].map((name) => join(name)));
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
  const [reader, quiet, maker] = await Promise.all(['Reader', 'Quiet', 'Maker'].map((name) => join(name)));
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

// One person, one account ------------------------------------------------------------------------------

test('one Gmail inbox opens one account, however it is written', async () => {
  const stem = `a${Date.now()}`;
  const make = (email: string) => open().auth.signUp({ email, password: 'a-long-password', options: { data: { name: 'Gmail', age: 'adult' } } });
  assert.ifError((await make(`${stem}x@gmail.com`)).error);
  for (const email of [`${stem}.x@gmail.com`, `${stem}x+two@gmail.com`, `${stem}x@googlemail.com`, `${stem.toUpperCase()}X@gmail.com`]) assert.ok((await make(email)).error, email);
  assert.equal(sql(`select count(*) from auth.users where email like '${stem}%'`), '1');
});

const codeTo = (who: Someone, phone: string, code = 'right') => server.rpc('reserve_code', { person: who.id, phone, code }).then((r) => r.data);
const useCode = (who: Someone, code: string) => server.rpc('use_code', { person: who.id, code }).then((r) => r.data);
const number = () => `+23480${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

test('a phone number belongs to one account for good, even after that account is deleted', async () => {
  const [first, second] = await Promise.all([join('First', false), join('Second', false)]);
  refused(await first.db.rpc('reserve_code', { person: first.id, phone: number(), code: 'x' }));
  refused(await first.db.rpc('use_code', { person: first.id, code: 'x' }));
  assert.equal((await first.db.from('listings').insert(home)).error?.hint, 'phone_needed');
  assert.equal((await first.db.rpc('open_conversation', { other: seller.id })).error?.hint, 'phone_needed');
  const phone = number();
  assert.equal(await codeTo(first, phone), 'ok');
  assert.equal(await codeTo(second, phone), 'ok', 'two people may both be asked, but only one can win');
  assert.deepEqual((await Promise.all([useCode(first, 'right'), useCode(second, 'right')])).sort(), ['ok', 'taken']);
  const owner = sql(`select user_id from private.phone_claims where key = private.scramble('${phone}')`) === first.id ? first : second;
  const other = owner === first ? second : first;
  await post(owner);
  assert.ifError((await owner.db.rpc('hide_my_phone')).error);
  assert.equal(sql(`select phone is null from public.profiles where id = '${owner.id}'`), 't');
  assert.equal(await codeTo(other, phone), 'taken');
  assert.ifError((await owner.db.rpc('delete_my_account')).error);
  assert.equal(await codeTo(other, phone), 'taken');
  assert.equal(sql(`select count(*) from private.phone_claims where key like '%${phone.slice(1)}%'`), '0', 'the number itself is not kept');
});

test('three codes an hour for each number and each email, whoever asks', async () => {
  const people = await Promise.all(['A', 'B', 'C', 'D'].map((name) => join(`Coder ${name}`, false)));
  const phone = number();
  assert.deepEqual((await Promise.all(people.map((who) => codeTo(who, phone)))).sort(), ['ok', 'ok', 'ok', 'too_many']);
  const one = await join('Many numbers', false);
  assert.deepEqual((await Promise.all([1, 2, 3, 4].map(() => codeTo(one, number())))).sort(), ['ok', 'ok', 'ok', 'too_many']);
});

test('a code can be guessed five times and then it is dead', async () => {
  const me = await join('Guesser', false);
  await codeTo(me, number());
  assert.deepEqual(await Promise.all([1, 2, 3, 4, 5].map((i) => useCode(me, `no${i}`))), Array(5).fill('wrong'));
  assert.equal(await useCode(me, 'right'), 'old');
});

test('a script is noticed, and stopped only at a speed no person reaches', async () => {
  const bot = await join('Bot');
  const posts = (await bot.db.from('posts').insert(Array.from({ length: 10 }, (_, i) => ({ body: `One ${i}` }))).select('id')).data!;
  assert.equal(sql(`select count(*) from private.flags where user_id = '${bot.id}'`), '0');
  for (const { id } of posts.slice(0, 8)) await bot.db.from('comments').insert({ post_id: id, body: 'Nice' });
  assert.equal(sql(`select kind from private.flags where user_id = '${bot.id}' and kind = 'fast'`), 'fast');
  assert.equal(sql(`select closed from public.profiles where id = '${bot.id}'`), 'f', 'flagged, not locked');
  const burst = await Promise.all(Array.from({ length: 40 }, () => bot.db.from('comments').insert({ post_id: posts[0].id, body: 'Nice' })));
  assert.ok(burst.some((b) => b.error?.hint === 'too_fast' || b.error?.hint === 'too_many'));
});

// Deals, holds and payments ---------------------------------------------------------------------------------

const act = (who: Someone, action: string, target: string, yes = true) => who.db.rpc('team_action', { action, target, yes });
const stand = (id: string) => sql(`select status || ' ' || on_hold from public.deals where id = '${id}'`);

test('the same deal sent twice at once is one deal, and two answers at once count once', async () => {
  const [a, b] = await Promise.all([join('Twice A'), join('Twice B')]);
  await talk(a, b);
  const same = offer(b);
  const ids = (await Promise.all([1, 2, 3, 4].map(() => a.db.rpc('propose_deal', same)))).map((r) => r.data);
  assert.equal(new Set(ids).size, 1);
  const results = await Promise.all([1, 2, 3, 4].map(() => answer(b, ids[0], 'accept')));
  assert.equal(results.filter((r) => !r.error).length, 1);
});

test('two accounts on one phone wait for the team, and a real customer loses nothing', async () => {
  const [a, b, c] = await Promise.all([join('Same A'), join('Same B'), join('Same C')]);
  await talk(a, b);
  const device = crypto.randomUUID();
  await visit(a, device); await visit(b, device);
  const { data: id } = await a.db.rpc('propose_deal', offer(b));
  assert.equal(stand(id), 'proposed true');
  assert.ifError((await answer(b, id, 'accept')).error);
  assert.equal(stand(id), 'proposed true', 'the answer is kept, and nothing moves yet');
  refused(await c.db.rpc('review_queue'));
  refused(await act(a, 'decide_deal', id));
  const waiting = (await team.db.rpc('review_queue')).data.deals.find((d: { id: string }) => d.id === id);
  assert.ok(waiting.reasons.includes('same_device') && waiting.facts.length === 2 && waiting.facts[0].ip === '102.89.1.1');
  assert.ifError((await act(team, 'decide_deal', id)).error);
  assert.equal(stand(id), 'agreed false', 'the kept answer counts by itself');
  assert.ifError((await answer(b, id, 'done')).error);
  assert.equal(stand(id), 'done false', 'not held a second time');
});

test('a deal made without going through the site is held, and a stopped deal is cancelled', async () => {
  const [a, b] = await Promise.all([join('Direct A'), join('Direct B')]);
  await talk(a, b);
  sql(`delete from private.session_facts where user_id = '${a.id}'`);
  const { data: id } = await a.db.rpc('propose_deal', offer(b));
  assert.equal(stand(id), 'proposed true');
  assert.ifError((await act(team, 'decide_deal', id, false)).error);
  assert.equal(stand(id), 'cancelled false');
  refused(await answer(b, id, 'accept'));
});

test('many phones on one internet address is normal and holds nothing', async () => {
  const [a, b] = await Promise.all([join('Cafe A'), join('Cafe B')]);
  await talk(a, b);
  const { data: id } = await a.db.rpc('propose_deal', offer(b));
  assert.equal(stand(id), 'proposed false');
});

test('a big deal needs an identity check, and only another team member can give it', async () => {
  const [a, b] = await Promise.all([join('Big A'), join('Big B')]);
  await talk(a, b);
  const big = offer(b, { amount: 9000000 });
  assert.equal((await a.db.rpc('propose_deal', big)).error?.hint, 'identity_needed');
  const paths = (who: Someone) => ({ legal_name: 'Ada Example', kind: 'passport', document: `${who.id}/one.jpg`, face: `${who.id}/two.jpg` });
  assert.equal((await a.db.rpc('send_identity', paths(a))).error?.hint, 'photos_needed');
  for (const who of [a, b]) {
    for (const name of ['one', 'two']) await server.storage.from('identity').upload(`${who.id}/${name}.jpg`, new Blob(['x'], { type: 'image/jpeg' }));
    assert.ifError((await who.db.rpc('send_identity', paths(who))).error);
  }
  refused(await a.db.rpc('send_identity', { ...paths(a), document: `${b.id}/one.jpg` }));
  refused(await act(a, 'confirm_identity', a.id));
  refused(await a.db.rpc('open_identity', { person: b.id }));
  assert.equal((await team.db.rpc('open_identity', { person: a.id })).data[0].legal_name, 'Ada Example');
  assert.ifError((await act(team, 'confirm_identity', a.id)).error);
  assert.ifError((await act(team, 'confirm_identity', b.id)).error);
  const { data: id, error } = await a.db.rpc('propose_deal', big);
  assert.ifError(error);
  assert.equal(stand(id), 'proposed false');
  assert.ifError((await answer(b, id, 'accept')).error);
});

test('nobody is charged twice, and a wrong amount waits for the team', async () => {
  const me = await join('Plan payer');
  const start = (key: string = crypto.randomUUID(), amount = 5000) => server.rpc('start_payment', { person: me.id, purpose: 'plan', amount, currency: 'NGN', key }).then((r) => r.data as string);
  const settle = (event: string, reference: string, amount = 5000) => server.rpc('settle_payment', { event, reference, amount, currency: 'NGN' }).then((r) => r.data);
  refused(await me.db.rpc('start_payment', { person: me.id, purpose: 'plan', amount: 1, currency: 'NGN', key: crypto.randomUUID() }));
  refused(await me.db.rpc('settle_payment', { event: 'x', reference: crypto.randomUUID(), amount: 1, currency: 'NGN' }));
  const ids = await Promise.all([start(), start(), start()]);
  assert.equal(new Set(ids).size, 1, 'three taps, one payment');
  const event = crypto.randomUUID();
  assert.deepEqual((await Promise.all([settle(event, ids[0]), settle(event, ids[0]), settle(event, ids[0])])).sort(), ['again', 'again', 'paid']);
  const renews = sql(`select renews_on from public.subscriptions where user_id = '${me.id}'`);
  assert.equal(await settle(crypto.randomUUID(), ids[0]), 'refund');
  assert.equal(sql(`select renews_on from public.subscriptions where user_id = '${me.id}'`), renews);
  const next = await start();
  assert.notEqual(next, ids[0]);
  assert.equal(await settle(crypto.randomUUID(), next, 50), 'held');
  assert.equal(await start(), next, 'a held payment blocks a second one');
  assert.ifError((await act(team, 'decide_payment', next, false)).error);
  assert.equal(sql(`select status from private.payments where id = '${next}'`), 'refund');
});

// Leaving and signing out ---------------------------------------------------------------------------------------

test('leaving keeps the records the law asks for, hides the person, and lets go when the time is up', async () => {
  const [a, b] = await Promise.all([join('Keeper'), join('Other side')]);
  await talk(a, b);
  const id = await deal(a, b);
  const listing = await post(a);
  assert.ifError((await a.db.rpc('delete_my_account')).error);
  refused(await a.db.from('deals').select('id'));
  assert.deepEqual((await guest.from('profiles').select('name, closed').eq('id', a.id).single()).data, { name: 'Deleted account', closed: true });
  refused(await guest.from('listings').select('id').eq('id', listing));
  assert.equal((await b.db.from('deals').select('seller_name').eq('id', id).single()).data?.seller_name, 'Keeper', 'the other person keeps their receipt');
  assert.equal(sql(`select keep_until from private.left_people where user_id = '${a.id}'`), `${new Date().getUTCFullYear() + 7}-12-31`);
  assert.equal(sql(`select count(*) from public.messages where sender_id = '${a.id}'`), '0');
  assert.match(sql(`select email from auth.users where id = '${a.id}'`), /@left\.invalid$/);
  sql(`update private.left_people set keep_until = current_date - 1 where user_id = '${a.id}'`);
  assert.ifError((await server.rpc('daily_upkeep')).error);
  assert.equal(sql(`select count(*) from auth.users where id = '${a.id}'`), '0');
  assert.ok((await server.rpc('chores')).data.some((c: { folder: string }) => c.folder === a.id));
});

test('someone under investigation can’t erase the evidence by leaving', async () => {
  const bad = await join('Runner');
  const listing = await post(bad);
  const { data: report } = await buyer.db.from('reports').insert({ profile_id: bad.id, reason: 'scam' }).select('id').single();
  assert.ifError((await bad.db.rpc('delete_my_account')).error);
  assert.equal(sql(`select count(*) from public.listings where id = '${listing}'`), '1');
  refused(await guest.from('listings').select('id').eq('id', listing));
  await server.rpc('daily_upkeep');
  assert.equal(sql(`select count(*) from public.listings where id = '${listing}'`), '1');
  assert.ifError((await act(team, 'legal_hold', bad.id)).error);
  assert.ifError((await act(team, 'resolve_report', report!.id)).error);
  await server.rpc('daily_upkeep');
  assert.equal(sql(`select count(*) from public.listings where id = '${listing}'`), '1', 'the legal hold still counts');
  assert.ifError((await act(team, 'legal_hold', bad.id, false)).error);
  await server.rpc('daily_upkeep');
  assert.equal(sql(`select count(*) from auth.users where id = '${bad.id}'`), '0');
});

test('a new password signs out every device at once', async () => {
  const me = await join('New password');
  const email = sql(`select email from auth.users where id = '${me.id}'`);
  const other = open();
  assert.ifError((await other.auth.signInWithPassword({ email, password: 'a-long-password' })).error);
  await me.db.auth.updateUser({ password: 'another-long-password', current_password: 'a-long-password' });
  refused(await me.db.from('posts').insert({ body: 'Still here?' }).select('id'));
  refused(await other.from('posts').insert({ body: 'Still here?' }).select('id'));
  assert.ok((await other.auth.refreshSession()).error);
  assert.ifError((await open().auth.signInWithPassword({ email, password: 'another-long-password' })).error);
});

test('a post can point only to a known social site', async () => {
  for (const source of ['http://tiktok.com/@a/video/1', 'https://tiktok.com.evil.com/a', 'javascript:alert(1)', 'https://evil.com/?https://www.tiktok.com/a']) refused(await seller.db.from('posts').insert({ body: 'Look', source }).select('id'));
  assert.ifError((await seller.db.from('posts').insert({ body: 'Look', source: 'https://www.tiktok.com/@a/video/123' })).error);
});

/** Runs with the rule that new sellers wait, as on the real site. */
async function checking(work: () => Promise<void>) {
  sql('update private.settings set listing_checks = true');
  try { await work(); } finally { sql('update private.settings set listing_checks = false'); }
}
const repair = { category: 'gadget_repair', title: 'Phone screens replaced', price_unit: 'job' };
const decide = (who: Someone, listing: string, answer: string, words = '') => who.db.rpc('decide_listing', { listing, answer, words });
const shown = async (id: string) => (await guest.from('listings').select('id').eq('id', id)).data?.length === 1;
const inFeed = async (id: string) => (await guest.from('posts').select('id').eq('listing_id', id)).data?.length === 1;
const myCheck = async (who: Someone, listing: string) => (await who.db.rpc('my_listing_check', { listing }).maybeSingle()).data as { status: string; note: string; papers: number; identity: string } | null;

test('a stranger’s first three posts wait, then they post freely', () => checking(async () => {
  const me = await join('New repairer');
  const hunter = await join('Hunter');
  assert.ifError((await hunter.db.from('saved_searches').insert({ categories: ['gadget_repair'], country: 'NG', city: 'Port Harcourt' })).error);
  const first = await post(me, repair);
  assert.equal(await shown(first), false);
  assert.equal(await inFeed(first), false);
  assert.equal((await myCheck(me, first))?.status, 'waiting');
  assert.equal(await myCheck(buyer, first), null);
  refused(await buyer.db.from('listings').select('id').eq('id', first));
  // No road past the team.
  for (const status of ['active', 'taken']) await me.db.from('listings').update({ status }).eq('id', first);
  await me.db.from('listings').update({ price: 5 }).eq('id', first);
  await team.db.rpc('team_action', { action: 'hide_listing', target: first, yes: false });
  assert.equal(await shown(first), false);
  refused(await decide(me, first, 'approve'));
  refused(await me.db.rpc('listing_queue'));
  refused(await me.db.rpc('open_listing_check', { listing: first }));
  const matches = () => sql(`select count(*) from public.alerts where user_id = '${hunter.id}' and kind = 'match'`);
  assert.equal(matches(), '0');
  sql(`update public.listings set created_at = now() - interval '2 days' where id = '${first}'; update public.posts set created_at = now() - interval '2 days' where listing_id = '${first}'`);

  assert.ok(((await team.db.rpc('listing_queue')).data as { id: string }[]).some((l) => l.id === first));
  assert.ifError((await decide(team, first, 'approve')).error);
  assert.equal(await shown(first), true);
  assert.equal(await inFeed(first), true);
  assert.equal(matches(), '1');
  assert.equal(sql(`select created_at > now() - interval '1 minute' from public.posts where listing_id = '${first}'`), 't');
  assert.equal((await me.db.from('alerts').select('kind').eq('kind', 'check')).data?.length, 1);
  refused(await decide(team, first, 'approve'));

  for (const n of [2, 3]) {
    const id = await post(me, { ...repair, title: `Repair number ${n}` });
    assert.equal(await shown(id), false);
    assert.ifError((await decide(team, id, 'approve')).error);
  }
  // Selling and deleting doesn't start the count again.
  await me.db.from('listings').delete().eq('id', first);
  assert.equal(await shown(await post(me, { ...repair, title: 'Repair number 4' })), true);
  assert.equal(await shown(await post(me, { category: 'land', price_unit: 'total' })), false, 'land always waits');
}));

test('homes and cars need to know who the seller is, and papers stay private', () => checking(async () => {
  const me = await join('Unknown agent');
  const id = await post(me);
  assert.equal((await decide(team, id, 'approve')).error?.hint, 'identity_first');
  const paper = `${id}/${crypto.randomUUID()}.jpg`;
  refused(await me.db.storage.from('papers').upload(paper, new Blob(['x'], { type: 'image/jpeg' })));
  assert.equal((await me.db.rpc('send_papers', { listing: id, files: [paper], words: '' })).error?.hint, 'photos_needed');
  assert.ifError((await server.storage.from('papers').upload(paper, new Blob(['x'], { type: 'image/jpeg' }))).error);
  refused(await buyer.db.rpc('send_papers', { listing: id, files: [paper], words: '' }));
  assert.equal((await decide(team, id, 'more')).error?.hint, 'say_why');
  assert.ifError((await decide(team, id, 'more', 'Send the letter from the owner.')).error);
  assert.deepEqual([(await myCheck(me, id))?.status, (await myCheck(me, id))?.note], ['more', 'Send the letter from the owner.']);
  assert.ifError((await me.db.rpc('send_papers', { listing: id, files: [paper], words: 'Here it is' })).error);
  assert.deepEqual([(await myCheck(me, id))?.status, (await myCheck(me, id))?.papers], ['waiting', 1]);
  for (const who of [me, buyer]) assert.ok((await who.db.storage.from('papers').createSignedUrl(paper, 60)).error);
  const before = sql(`select count(*) from private.team_log where action = 'open_papers' and target = '${id}'`);
  assert.deepEqual(((await team.db.rpc('open_listing_check', { listing: id })).data as { papers: string[] }).papers, [paper]);
  assert.ifError((await team.db.storage.from('papers').createSignedUrl(paper, 60)).error);
  assert.equal(Number(sql(`select count(*) from private.team_log where action = 'open_papers' and target = '${id}'`)), Number(before) + 1);

  await team.db.rpc('team_action', { action: 'check_seller', target: me.id, yes: true });
  assert.ifError((await decide(team, id, 'approve')).error);
  assert.equal(await shown(id), true);
  // A price may change, and the home may be taken. Swapping it for another home goes back to the team.
  assert.ifError((await me.db.from('listings').update({ price: 950000 }).eq('id', id)).error);
  assert.ifError((await me.db.from('listings').update({ status: 'taken' }).eq('id', id)).error);
  assert.ifError((await me.db.from('listings').update({ status: 'active' }).eq('id', id)).error);
  assert.equal(await shown(id), true);
  assert.ifError((await me.db.from('listings').update({ title: 'Five-bedroom duplex' }).eq('id', id)).error);
  assert.equal(await shown(id), false);
  assert.equal(await inFeed(id), false);
  assert.ifError((await decide(team, id, 'refuse', 'This is a different home.')).error);
  assert.ifError((await me.db.from('listings').update({ title: 'Two-bedroom flat' }).eq('id', id)).error);
  assert.equal((await myCheck(me, id))?.status, 'waiting');
  // A cheap service can't turn into a house.
  const small = await post(me, repair);
  assert.equal(await shown(small), true, 'a Checked seller skips the first three');
  assert.ifError((await me.db.from('listings').update({ category: 'homes_sale' }).eq('id', small)).error);
  assert.equal(await shown(small), false);
  await me.db.from('listings').delete().eq('id', id);
  assert.equal(sql(`select count(*) from private.file_chores where folder = '${id}' and bucket = 'papers'`), '1');
}));

test('the team can take an approved post down, and the seller can’t edit it back', () => checking(async () => {
  const me = await join('Taken down');
  const id = await post(me, repair);
  assert.ifError((await decide(team, id, 'approve')).error);
  assert.equal(sql(`select count(*) from private.approved_posts where seller_id = '${me.id}'`), '1');
  await team.db.rpc('team_action', { action: 'hide_listing', target: id, yes: true });
  assert.equal(sql(`select count(*) from private.approved_posts where seller_id = '${me.id}'`), '0');
  refused(await me.db.from('listings').update({ title: 'Something else now' }).eq('id', id).select('id'));
  await team.db.rpc('team_action', { action: 'hide_listing', target: id, yes: false });
  assert.equal(await shown(id), true);
}));

test('people under 18 can’t offer homes or cars', async () => {
  const me = await join('Teenager');
  sql(`insert into private.minors values ('${me.id}', current_date + 300) on conflict do nothing`);
  assert.equal((await me.db.from('listings').insert({ ...home, category: 'car_hire' })).error?.hint, 'adults_only');
  const id = await post(me, repair);
  assert.equal((await me.db.from('listings').update({ category: 'land' }).eq('id', id)).error?.hint, 'adults_only');
});

test('three real members hide a post until the team looks, and new accounts can’t', async () => {
  const owner = await join('Reported');
  const id = await post(owner);
  const people = await Promise.all([1, 2, 3, 4].map((n) => join(`Reporter ${n}`)));
  const report = (who: Someone, extra: object = { listing_id: id }) => who.db.from('reports').insert({ ...extra, reason: 'scam' });
  for (const who of people) assert.ifError((await report(who)).error);
  assert.equal(await shown(id), true, 'accounts made today don’t count');
  sql(`update public.profiles set created_at = now() - interval '3 days' where id in (${people.map((p) => `'${p.id}'`).join()}); delete from public.reports where listing_id = '${id}'`);
  for (const who of people.slice(0, 2)) assert.ifError((await report(who)).error);
  await report(people[0]);
  assert.equal(await shown(id), true, 'one person counts once');
  assert.ifError((await report(people[2])).error);
  assert.equal(await shown(id), false);
  assert.equal(sql(`select closed from public.profiles where id = '${owner.id}'`), 'f');
  assert.equal(sql(`select count(*) from private.flags where user_id = '${owner.id}' and kind = 'reports'`), '1');
  refused(await owner.db.from('listings').update({ status: 'active' }).eq('id', id).select('id'));
  await team.db.rpc('team_action', { action: 'hide_listing', target: id, yes: false });
  assert.equal(await shown(id), true);
  assert.ifError((await report(people[3])).error);
  assert.equal(await shown(id), true, 'the old reports are dealt with');
  const { data: update } = await owner.db.from('posts').insert({ body: 'Pay me first' }).select('id').single();
  for (const who of people.slice(0, 3)) assert.ifError((await report(who, { post_id: update!.id })).error);
  refused(await guest.from('posts').select('id').eq('id', update!.id));
});

const postCheck = async (who: Someone, id: string) => (await who.db.rpc('my_post_check', { post: id }).maybeSingle()).data as { status: string; note: string } | null;
const judge = (who: Someone, id: string, answer: string, words = '') => who.db.rpc('decide_post', { post: id, answer, words });
const seen = async (id: string) => (await guest.from('posts').select('id').eq('id', id)).data?.length === 1;
const say = async (who: Someone, body: string, extra = {}) => {
  const { data, error } = await who.db.from('posts').insert({ body, ...extra }).select('id').single();
  assert.ifError(error);
  return data!.id as string;
};
const want = async (who: Someone, title: string, details = '') => {
  const { data, error } = await who.db.from('requests').insert({ category: 'homes_rent', title, details, country: 'NG', city: 'Port Harcourt', currency: 'NGN' }).select('id').single();
  assert.ifError(error);
  return { id: data!.id as string, post: sql(`select id from public.posts where request_id = '${data!.id}'`) };
};

test('a new person’s updates and requests wait too, and no road goes round it', () => checking(async () => {
  const me = await join('New poster');
  const friend = await join('Tagged friend');
  const handle = sql(`select handle from public.profiles where id = '${friend.id}'`);
  const first = await say(me, `Finished a wig today @${handle}`);
  assert.equal(await seen(first), false);
  refused(await buyer.db.from('posts').select('id').eq('id', first));
  assert.equal((await postCheck(me, first))?.status, 'waiting');
  assert.equal(await postCheck(buyer, first), null);
  const told = () => sql(`select count(*) from public.alerts where user_id = '${friend.id}' and kind = 'mention'`);
  assert.equal(told(), '0');
  for (const rpc of ['post_queue', 'open_post_check']) refused(await me.db.rpc(rpc, rpc === 'post_queue' ? {} : { post: first }));
  refused(await judge(me, first, 'approve'));
  refused(await guest.rpc('post_queue'));
  await act(team, 'hide_post', first, false);
  assert.equal(await seen(first), false, 'the show button can’t skip the check');

  const request = await want(me, 'Two-bedroom flat in Woji');
  refused(await guest.from('requests').select('id').eq('id', request.id));
  refused(await me.db.from('requests').update({ status: 'open' }).eq('id', request.id).select('id'));
  await act(team, 'hide_request', request.id, false);
  assert.equal(await seen(request.post), false);
  const queue = (await team.db.rpc('post_queue')).data as { id: string; kind: string }[];
  assert.ok(queue.some((p) => p.id === first) && queue.some((p) => p.id === request.post && p.kind === 'request'));

  assert.equal((await judge(team, first, 'more')).error?.hint, 'say_why');
  assert.ifError((await judge(team, first, 'more', 'Who made this wig?')).error);
  assert.deepEqual(await postCheck(me, first), { status: 'more', note: 'Who made this wig?' });
  refused(await buyer.db.rpc('answer_post_check', { post: first, words: 'Me' }));
  assert.ifError((await me.db.rpc('answer_post_check', { post: first, words: 'I made it' })).error);
  assert.ifError((await judge(team, first, 'approve')).error);
  assert.equal(await seen(first), true);
  assert.equal(told(), '1');
  refused(await judge(team, first, 'approve'));
  assert.ifError((await judge(team, request.post, 'approve')).error);
  assert.equal((await guest.from('requests').select('status').eq('id', request.id).single()).data?.status, 'open');
  assert.equal(await seen(request.post), true);
  assert.ifError((await judge(team, await say(me, 'My third post'), 'approve')).error);

  // Trusted for everyday posts now, but not for homes, silent videos or listings.
  assert.equal(await seen(await say(me, 'New braids this week, come and see')), true);
  assert.equal(await seen((await want(me, 'Self contain near UNIPORT', 'I need it before school opens.')).post), true);
  assert.equal(await seen(await say(me, 'Clean 2 bedroom flat for rent, call me')), false);
  assert.equal(await seen((await want(me, 'Flat in Woji', 'I have a flat, WhatsApp me')).post), false);
  assert.equal(await seen(await say(me, '🔥', { video: `${me.id}/a.mp4`, poster: `${me.id}/a.webp` })), false);
  assert.equal(await shown(await post(me, repair)), false, 'updates don’t count towards listings');
}));

test('people we know post updates freely, and a post taken down stops counting', () => checking(async () => {
  const known = await join('Known agent');
  await act(team, 'check_seller', known.id);
  const reel = await say(known, 'House for sale in GRA, call me', { video: `${known.id}/a.mp4`, poster: `${known.id}/a.webp` });
  assert.equal(await seen(reel), true);
  const me = await join('Soon refused');
  const id = await say(me, 'Nails today');
  assert.ifError((await judge(team, id, 'approve')).error);
  const count = () => sql(`select count(*) from private.approved_posts where seller_id = '${me.id}'`);
  assert.equal(count(), '1');
  await act(team, 'hide_post', id);
  assert.equal(count(), '0');
  await act(team, 'hide_post', id, false);
  assert.equal(await seen(id), true);
  const second = await say(me, 'Waiting post');
  assert.ifError((await me.db.from('posts').delete().eq('id', second)).error);
  assert.equal(sql(`select count(*) from private.post_checks where post_id = '${second}'`), '0');
}));
