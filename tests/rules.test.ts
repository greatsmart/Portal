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
