'use server';

import { PLACE, isFeedKind, toPlaceChoice, writePlace } from '@/lib/where';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import { REPORT_REASONS, canBeRemote, isCategory, isCondition, hasCondition, isId, isUnit, safePath, toAmount, toCount, toPhone, toTopic } from '@/lib/catalog';
import { cityKey, currencyOf, isCountry, isCurrency, toPlace } from '@/lib/places';
import { siteUrl } from '@/lib/site';
import { visitorCode } from '@/lib/visitor';
import { SUPABASE_KEY, SUPABASE_URL, isLive } from '@/lib/supabase/config';
import { db, myAccount, myId, signInDoor } from '@/lib/supabase/server';
import { passwordProblem } from '@/lib/password';
import { ageFrom } from '@/lib/age';
import { CHOICE, VISITOR, myChoice } from '@/lib/consent';
import { record } from '@/lib/posthog';
import { stopEmails } from '@/lib/stop';
import { ANSWERS, READY, isAnswer, isDoor, type Ready } from '@/lib/survey';
import { forgetPerson } from '@/lib/navon-training';
import { findPeople, getComments, getFeed } from '@/lib/data';
import type { Comment, FeedFilter, FeedPage, FormState, Person } from '@/lib/types';

const PREVIEW: FormState = { error: 'This is a preview, so nothing is saved yet. Sign-up and posting open when Portal launches.' };
const SIGN_IN: FormState = { error: 'Your session has ended. Sign in again, then retry.' };

const text = (form: FormData, name: string) => String(form.get(name) ?? '').replace(/\r\n/g, '\n').trim();
const fail = (error: string): FormState => ({ error, at: Date.now() });
/** The form makes this id before it is sent, so sending it again after a lost connection can't post it twice. */
const formId = (form: FormData) => { const key = text(form, 'key'); return isId(key) ? key : crypto.randomUUID(); };
const done = (message: string): FormState => ({ done: message, at: Date.now() });

function explain(error: { code?: string; hint?: string | null; message: string }): FormState {
  if (error.hint === 'too_many') return fail('You have reached the limit for now. Try again later.');
  if (error.hint === 'too_many_searches') return fail('You have saved 20 searches, which is the most. Delete one first.');
  if (error.hint === 'too_many_items') return fail('Your menu has 200 items, which is the most. Delete one first.');
  if (error.code === '42501') return fail('You can’t do that. The post or person may no longer be available.');
  console.error('database error', error.code, error.message);
  return fail('That didn’t save. Check your connection and try again.');
}

/** Checks the password of the person who is signed in, without starting a new sign-in for them. */
async function isMyPassword(password: string): Promise<boolean> {
  const { data } = await (await db()).auth.getClaims();
  if (!data?.claims.email || !password) return false;
  const { auth } = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await auth.signInWithPassword({ email: data.claims.email, password });
  if (error) return false;
  await auth.signOut({ scope: 'local' });
  return true;
}

// Accounts --------------------------------------------------------------------

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  // First, before anything is read or sent anywhere. The date itself goes no further than this function.
  const age = ageFrom(text(form, 'born'));
  if (age.is === 'child') return fail('You can’t join Portal yet. We haven’t kept anything you typed.');
  if (age.is === 'wrong') return fail('Check your date of birth.');
  if (age.is === 'teen' && form.get('guardian') !== 'on') return fail('Ask a parent or guardian first, then tick the box.');
  if (!isLive) return PREVIEW;
  const name = text(form, 'name');
  const password = String(form.get('password') ?? '');
  const next = safePath(form.get('next'), '/account/profile');
  if (name.length < 2 || name.length > 60) return fail('Enter your name or business name, up to 60 characters.');
  const problem = await passwordProblem(password, [name, text(form, 'email').split('@')[0]]);
  if (problem) return fail(problem);
  if (form.get('agree') !== 'on') return fail('Tick the box to agree to the rules before you join.');
  const { data, error } = await (await signInDoor()).signUp({
    email: text(form, 'email'),
    password,
    options: { data: { name, ...(age.is === 'teen' ? { age: age.adultFrom, guardian: 'yes' } : { age: 'adult' }) }, emailRedirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) {
    if (error.code === 'user_already_exists') return fail('That email already has an account. Sign in instead.');
    if (error.code === 'weak_password') return fail('That password is too easy to guess. Try a longer one.');
    if (error.code === 'email_address_invalid' || error.code === 'validation_failed') return fail('Check the email address and try again.');
    console.error('sign-up error', error.code);
    return fail('We couldn’t create the account. Wait a minute and try again.');
  }
  if (!data.session) return done('Check your email. Open the link we sent you to finish joining.');
  redirect(next);
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  const door = await signInDoor();
  const { error } = await door.signInWithPassword({
    email: text(form, 'email'), password: String(form.get('password') ?? ''),
  });
  if (error?.code === 'email_not_confirmed') return fail('Open the link in the email we sent you first, then sign in.');
  if (error?.status === 429) return fail('Too many tries. Wait a few minutes, then try again.');
  if (error) return fail('That email and password don’t match an account.');
  const next = safePath(form.get('next'));
  revalidatePath('/', 'layout');
  const { data: level } = await door.mfa.getAuthenticatorAssuranceLevel();
  if (level?.nextLevel === 'aal2' && level.currentLevel !== 'aal2') redirect(`/sign-in/code?next=${encodeURIComponent(next)}`);
  redirect(next);
}

export async function signOut() {
  if (isLive) await (await db()).auth.signOut({ scope: 'local' });
  revalidatePath('/', 'layout');
  redirect('/');
}

export async function sendReset(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  await (await signInDoor()).resetPasswordForEmail(text(form, 'email'), {
    redirectTo: `${siteUrl()}/auth/callback?next=/account/password`,
  });
  // The same answer either way, so this form can't be used to find out who has an account.
  return done('If that email has an account, a link to set a new password is on its way.');
}

/** True when the person just came in through a link we emailed, because they forgot their password. */
export async function cameFromReset(): Promise<boolean> {
  if (!isLive) return false;
  const { data } = await (await db()).auth.getClaims();
  const ways = (data?.claims.amr ?? []) as { method: string; timestamp: number }[];
  return ways.some((way) => way.method === 'recovery' && way.timestamp > Date.now() / 1000 - 900);
}

export async function setPassword(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  if (!(await myId())) return SIGN_IN;
  const password = String(form.get('password') ?? '');
  const current = String(form.get('current') ?? '');
  const client = await db();
  const { data } = await client.auth.getClaims();
  const problem = await passwordProblem(password, [data?.claims.email?.split('@')[0] ?? '']);
  if (problem) return fail(problem);
  if (!(await cameFromReset()) && !(await isMyPassword(current))) return fail('Your current password isn’t right.');
  const { error } = await client.auth.updateUser({ password, ...(current && { current_password: current }) });
  if (error?.code === 'same_password') return fail('That is already your password. Choose a different one.');
  if (error) return fail('We couldn’t change the password. Ask for a new link and try again.');
  await client.auth.signOut({ scope: 'others' });
  return done('Password changed. Every other phone and computer has been signed out.');
}

export async function signOutOthers(_: FormState, __: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  if (!(await myId())) return SIGN_IN;
  const { error } = await (await db()).auth.signOut({ scope: 'others' });
  return error ? fail('That didn’t work. Try again.') : done('Done. Only this device is still signed in.');
}

// Two-step sign-in -------------------------------------------------------------------

const code = (form: FormData) => text(form, 'code').replace(/\D/g, '');
const WRONG_CODE = 'That code isn’t right. Codes change every 30 seconds, so try the newest one.';

/** The picture and the key that connect an authenticator app. */
export async function startTwoStep(): Promise<{ error?: string; id?: string; picture?: string; key?: string }> {
  if (!isLive) return PREVIEW;
  if (!(await myId())) return SIGN_IN;
  const { mfa } = (await db()).auth;
  const { data: factors } = await mfa.listFactors();
  for (const factor of factors?.all ?? []) if (factor.status === 'unverified') await mfa.unenroll({ factorId: factor.id });
  const { data, error } = await mfa.enroll({ factorType: 'totp', issuer: 'Portal', friendlyName: 'Authenticator app' });
  if (error) return { error: 'We couldn’t start. Wait a minute and try again.' };
  return { id: data.id, picture: data.totp.qr_code, key: data.totp.secret };
}

export async function finishTwoStep(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  if (!(await myId())) return SIGN_IN;
  const { auth } = await db();
  const { error } = await auth.mfa.challengeAndVerify({ factorId: text(form, 'factor'), code: code(form) });
  if (error) return fail(WRONG_CODE);
  await auth.signOut({ scope: 'others' });
  revalidatePath('/', 'layout');
  redirect('/account/security?on=1');
}

export async function enterCode(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  if (!(await myAccount())) return SIGN_IN;
  const { mfa } = await signInDoor();
  const { data } = await mfa.listFactors();
  const factor = data?.totp[0];
  if (!factor) return SIGN_IN;
  const { error } = await mfa.challengeAndVerify({ factorId: factor.id, code: code(form) });
  if (error?.status === 429) return fail('Too many tries. Wait a few minutes, then try again.');
  if (error) return fail(WRONG_CODE);
  revalidatePath('/', 'layout');
  redirect(safePath(form.get('next')));
}

export async function stopTwoStep(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  if (!(await myId())) return SIGN_IN;
  const { auth } = await db();
  const { data } = await auth.mfa.listFactors();
  const factor = data?.totp[0];
  if (!factor) return done('Two-step sign-in is already off.');
  const { error } = await auth.mfa.challengeAndVerify({ factorId: factor.id, code: code(form) });
  if (error) return fail(WRONG_CODE);
  const removed = await auth.mfa.unenroll({ factorId: factor.id });
  if (removed.error) return fail('That didn’t work. Try again.');
  await auth.refreshSession();
  revalidatePath('/', 'layout');
  redirect('/account/security');
}

export async function saveProfile(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  const id = await myId();
  if (!id) return SIGN_IN;
  const name = text(form, 'name');
  const handle = text(form, 'handle').toLowerCase().replace(/^@/, '');
  const about = text(form, 'about');
  const rawPhone = text(form, 'phone');
  const country = isCountry(form.get('country')) ? String(form.get('country')) : null;
  const phone = rawPhone ? toPhone(rawPhone, country) : null;
  if (name.length < 2 || name.length > 60) return fail('Enter your name or business name, up to 60 characters.');
  if (!/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(handle)) {
    return fail('Your Portal address needs 3 to 30 letters, numbers or hyphens, and can’t start or end with a hyphen.');
  }
  if (about.length > 600) return fail('Keep the description under 600 characters.');
  if (rawPhone && !phone) return fail('Choose your country, or write the phone number with its country code, like +234 803 123 4567.');
  const trades = form.getAll('trades').filter(isCategory);
  const avatar = form.getAll('avatar').map(String).find((p) => p.startsWith(`${id}/`)) ?? null;
  const client = await db();
  const before = await client.from('profiles').select('avatar').eq('id', id).maybeSingle();
  const { error } = await client.from('profiles')
    .update({ name, handle, about, country, city: toPlace(text(form, 'city')), area: toPlace(text(form, 'area')), phone, trades, avatar }).eq('id', id);
  if (error?.code === '23505') return fail('Someone already uses that Portal address. Try another.');
  if (error?.hint === 'reserved_name') return fail('That name or address isn’t allowed. Leave out “Portal”, tick marks and unusual letters.');
  if (error) return explain(error);
  const old = before.data?.avatar as string | null | undefined;
  if (old && old !== avatar) await client.storage.from('photos').remove([old]);
  revalidatePath('/', 'layout');
  return done('Profile saved.');
}

export async function askForCheck(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  if (!(await myId())) return SIGN_IN;
  const { error } = await (await db()).from('check_requests').insert({ note: text(form, 'note').slice(0, 500) });
  if (error && error.code !== '23505') return explain(error);
  revalidatePath('/account/profile');
  return done('Request sent. We will contact you to arrange the check.');
}

export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  const id = await myId();
  if (!id) return SIGN_IN;
  if (text(form, 'confirm').toLowerCase() !== 'delete') return fail('Type the word delete to confirm.');
  if (!(await isMyPassword(String(form.get('password') ?? '')))) return fail('That password isn’t right.');
  const client = await db();
  for (const bucket of ['photos', 'videos']) {
    const files = client.storage.from(bucket);
    for (;;) {
      const { data, error } = await files.list(id, { limit: 100 });
      if (error) return fail(`We couldn’t remove your ${bucket}. Your account is still open. Try again.`);
      if (!data.length) break;
      const removed = await files.remove(data.map((file) => `${id}/${file.name}`));
      if (removed.error || !removed.data.length) return fail(`We couldn’t remove your ${bucket}. Your account is still open. Try again.`);
    }
  }
  const { error } = await client.rpc('delete_my_account');
  if (error) return explain(error);
  await forgetPerson(id);
  await client.auth.signOut({ scope: 'local' });
  revalidatePath('/', 'layout');
  redirect('/?left=1');
}

/** A one-time ticket for sending one file to the person's own folder. */
export async function openUpload(bucket: string, type: string): Promise<{ error?: string; path?: string; token?: string }> {
  if (!isLive) return PREVIEW;
  const me = await myId();
  if (!me) return SIGN_IN;
  const kinds: Record<string, Record<string, string>> = {
    photos: { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' },
    videos: { 'video/mp4': 'mp4', 'video/quicktime': 'mov' },
  };
  const ending = Object.hasOwn(kinds, bucket) && Object.hasOwn(kinds[bucket], type) ? kinds[bucket][type] : null;
  if (!ending) return { error: 'We can’t use that kind of file.' };
  const { data, error } = await (await db()).storage.from(bucket).createSignedUploadUrl(`${me}/${crypto.randomUUID()}.${ending}`);
  return error ? { error: 'You can’t add more files right now. Try again tomorrow.' } : { path: data.path, token: data.token };
}

/** One person's phone number, for members only. The database counts how many each member opens. */
export async function showPhone(person: string): Promise<{ error?: string; phone?: string }> {
  if (!isLive) return { error: 'Phone numbers show here when Portal launches.' };
  if (!(await myId())) return SIGN_IN;
  if (!isId(person)) return { error: 'That person is no longer on Portal.' };
  const { data, error } = await (await db()).rpc('phone_of', { person });
  if (error?.hint === 'too_many') return { error: 'You have opened many numbers today. Send a message instead, or come back tomorrow.' };
  if (error || !data) return { error: 'This number isn’t available. Send a message instead.' };
  return { phone: data };
}

/** Where something is and what its price is in. */
function readPlace(form: FormData): { error: string } | { country: string; city: string; area: string; currency: string } {
  const country = form.get('country');
  const city = toPlace(text(form, 'city'));
  const currency = form.get('currency') || (isCountry(country) ? currencyOf(country) : '');
  if (!isCountry(country)) return { error: 'Choose the country.' };
  if (cityKey(city).length < 2) return { error: 'Write the city or town.' };
  if (!isCurrency(currency)) return { error: 'Choose the currency.' };
  return { country, city, area: toPlace(text(form, 'area')), currency };
}

// Listings and requests -----------------------------------------------------------

/** True when an insert was refused only because the first try did arrive. */
async function alreadyMine(table: 'listings' | 'requests' | 'posts' | 'comments', id: string, code: string): Promise<boolean> {
  if (code !== '23505') return false;
  const owner = { listings: 'seller_id', requests: 'buyer_id', posts: 'author_id', comments: 'author_id' }[table];
  const { data } = await (await db()).from(table).select('id').eq('id', id).eq(owner, (await myId()) ?? '').maybeSingle();
  return Boolean(data);
}

export async function saveListing(_: FormState, form: FormData): Promise<FormState> {
  const category = form.get('category');
  const unit = form.get('price_unit');
  const title = text(form, 'title');
  const description = text(form, 'description');
  const place = readPlace(form);
  const price = toAmount(text(form, 'price'));
  if (!isCategory(category)) return fail('Choose what kind of listing this is.');
  if (title.length < 5 || title.length > 90) return fail('Write a title of 5 to 90 characters.');
  if (Number.isNaN(price)) return fail('Write the price as a whole number, like 250,000.');
  if (!isUnit(unit)) return fail('Choose what the price covers.');
  if ('error' in place) return fail(place.error);
  if (description.length < 20 || description.length > 3000) return fail('Describe it in 20 to 3,000 characters.');
  const facts = { beds: toCount(text(form, 'beds')), baths: toCount(text(form, 'baths')), seats: toCount(text(form, 'seats')) };
  const condition = hasCondition(category) && isCondition(form.get('condition')) ? form.get('condition') : null;
  if (Object.values(facts).some(Number.isNaN)) return fail('Write bedrooms, bathrooms and seats as numbers, like 3.');
  if (!isLive) return PREVIEW;
  const me = await myId();
  if (!me) return SIGN_IN;
  const photos = form.getAll('photos').map(String).filter((p) => p.startsWith(`${me}/`)).slice(0, 8);
  const values = { category, title, description, price, price_unit: unit, ...place, remote: form.get('remote') === 'on' && canBeRemote(category), photos, condition, ...facts };
  const client = await db();
  const id = text(form, 'id');
  let saved: string;
  if (id) {
    const before = await client.from('listings').select('photos').eq('id', id).eq('seller_id', me).maybeSingle();
    const { data, error } = await client.from('listings').update(values).eq('id', id).select('id').maybeSingle();
    if (error) return explain(error);
    if (!data) return fail('You can’t edit this listing.');
    const dropped = (before.data?.photos as string[] | undefined ?? []).filter((p) => !photos.includes(p));
    if (dropped.length) await client.storage.from('photos').remove(dropped);
    saved = id;
  } else {
    saved = formId(form);
    const { error } = await client.from('listings').insert({ ...values, id: saved });
    if (error && !(await alreadyMine('listings', saved, error.code))) return explain(error);
  }
  revalidatePath('/', 'layout');
  redirect(`/listing/${saved}`);
}

export async function setListingStatus(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  const status = form.get('status') === 'taken' ? 'taken' : 'active';
  const { data, error } = await (await db()).from('listings').update({ status }).eq('id', text(form, 'id')).select('id');
  if (error) return explain(error);
  if (!data.length) return fail('You can’t change this listing.');
  revalidatePath('/', 'layout');
  return done(status === 'taken' ? 'Marked as taken. Buyers no longer see it in search.' : 'Your listing is showing again.');
}

export async function deleteListing(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  const client = await db();
  const { data, error } = await client.from('listings').delete().eq('id', text(form, 'id')).select('photos').maybeSingle();
  if (error) return explain(error);
  if (!data) return fail('You can’t delete this listing.');
  if (data.photos.length) await client.storage.from('photos').remove(data.photos);
  revalidatePath('/', 'layout');
  redirect('/account');
}

export async function saveRequest(_: FormState, form: FormData): Promise<FormState> {
  const category = form.get('category');
  const title = text(form, 'title');
  const details = text(form, 'details');
  const place = readPlace(form);
  const budget = toAmount(text(form, 'budget'));
  if (!isCategory(category)) return fail('Choose what you are looking for.');
  if (title.length < 5 || title.length > 90) return fail('Say what you need in 5 to 90 characters.');
  if (Number.isNaN(budget)) return fail('Write the budget as a whole number, like 250,000.');
  if ('error' in place) return fail(place.error);
  if (details.length > 1500) return fail('Keep the details under 1,500 characters.');
  if (!isLive) return PREVIEW;
  if (!(await myId())) return SIGN_IN;
  const id = formId(form);
  const { error } = await (await db()).from('requests').insert({ id, category, title, details, budget, ...place });
  if (error && !(await alreadyMine('requests', id, error.code))) return explain(error);
  revalidatePath('/', 'layout');
  redirect(`/requests/${id}`);
}

export async function setRequestStatus(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  const status = form.get('status') === 'closed' ? 'closed' : 'open';
  const { data, error } = await (await db()).from('requests').update({ status }).eq('id', text(form, 'id')).select('id');
  if (error) return explain(error);
  if (!data.length) return fail('You can’t change this request.');
  revalidatePath('/', 'layout');
  return done(status === 'closed' ? 'Request closed.' : 'Request open again.');
}

export async function deleteRequest(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  const { data, error } = await (await db()).from('requests').delete().eq('id', text(form, 'id')).select('id');
  if (error) return explain(error);
  if (!data.length) return fail('You can’t delete this request.');
  revalidatePath('/', 'layout');
  redirect('/account');
}

// Talking to each other -------------------------------------------------------------

export async function sendMessage(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  if (!(await myId())) return SIGN_IN;
  const body = text(form, 'body');
  if (!body) return fail('Write a message first.');
  if (body.length > 2000) return fail('Keep the message under 2,000 characters.');
  const client = await db();
  let conversation = text(form, 'conversation');
  const starting = !conversation;
  if (starting) {
    const { data, error } = await client.rpc('open_conversation', { other: text(form, 'to') });
    if (error) return explain(error);
    conversation = data;
  }
  const listing = text(form, 'listing');
  const request = text(form, 'request');
  const { error } = await client.from('messages').insert({
    conversation_id: conversation, body, key: formId(form),
    listing_id: isId(listing) ? listing : null, request_id: isId(request) ? request : null,
  });
  if (error?.code === '42501') return fail('You can’t message this person.');
  if (error && error.code !== '23505') return explain(error);
  if (starting) {
    revalidatePath('/', 'layout');
    redirect(`/messages/${conversation}`);
  }
  await markRead(conversation);
  revalidatePath(`/messages/${conversation}`);
  return { done: '', at: Date.now() };
}

export async function markRead(conversation: string) {
  const id = await myId();
  if (!isLive || !id || !isId(conversation)) return;
  await (await db()).from('conversation_reads')
    .upsert({ conversation_id: conversation, user_id: id, read_at: new Date().toISOString() });
}

// The social side ---------------------------------------------------------------------
// In the preview these succeed without saving, so people can try them. The page says so.

async function mark(table: 'likes' | 'saves', post_id: string, on: boolean): Promise<FormState> {
  if (!isLive) return {};
  if (!(await myId())) return SIGN_IN;
  if (!isId(post_id)) return fail('That post is no longer here.');
  const rows = (await db()).from(table);
  const { error } = on ? await rows.insert({ post_id }) : await rows.delete().eq('post_id', post_id);
  return error && error.code !== '23505' ? explain(error) : {};
}
export const setLike = async (post: string, on: boolean) => mark('likes', post, on);
export const setSave = async (post: string, on: boolean) => mark('saves', post, on);

export async function setVote(post_id: string, take: boolean): Promise<FormState> {
  if (!isLive) return {};
  if (!(await myId())) return SIGN_IN;
  if (!isId(post_id)) return fail('That post is no longer here.');
  const votes = (await db()).from('votes');
  const added = await votes.insert({ post_id, take });
  if (!added.error) return {};
  if (added.error.code !== '23505') return explain(added.error);
  const { error } = await votes.update({ take }).eq('post_id', post_id);
  return error ? explain(error) : {};
}

/** People whose name or address starts to match, for tagging. */
export const searchPeople = async (q: string): Promise<Person[]> =>
  (await findPeople(q.slice(0, 40), 5)).map(({ id, handle, name, is_checked, avatar }) => ({ id, handle, name, is_checked, avatar }));

export async function setFollow(seller_id: string, on: boolean): Promise<FormState> {
  if (!isLive) return {};
  if (!(await myId())) return SIGN_IN;
  if (!isId(seller_id)) return fail('That person is no longer on Portal.');
  const table = (await db()).from('follows');
  const { error } = on ? await table.insert({ seller_id }) : await table.delete().eq('seller_id', seller_id);
  return error && error.code !== '23505' ? explain(error) : {};
}

export const moreFeed = async (filter: FeedFilter, before: string): Promise<FeedPage> =>
  getFeed({ following: Boolean(filter.following), saved: Boolean(filter.saved), reels: Boolean(filter.reels), topic: toTopic(filter.topic), kind: isFeedKind(filter.kind) ? filter.kind : undefined, place: toPlaceChoice(filter.place), author: filter.author && isId(filter.author) ? filter.author : undefined }, new Date(before).toISOString());
export const loadComments = async (post: string): Promise<Comment[]> => getComments(post);

export async function addComment(post_id: string, input: string, key: string): Promise<{ error?: string; id?: string }> {
  const body = input.trim();
  if (!body || body.length > 500) return { error: 'Write a comment of up to 500 characters.' };
  if (!isLive) return { id: crypto.randomUUID() };
  if (!(await myId())) return SIGN_IN;
  if (!isId(post_id)) return { error: 'That post is no longer here.' };
  const id = isId(key) ? key : crypto.randomUUID();
  const { error } = await (await db()).from('comments').insert({ id, post_id, body });
  if (error?.code === '42501') return { error: 'You can’t comment on this post.' };
  return error && !(await alreadyMine('comments', id, error.code)) ? { error: explain(error).error } : { id };
}

export async function deleteComment(id: string): Promise<FormState> {
  if (!isLive) return {};
  if (!isId(id)) return fail('That comment is no longer here.');
  const { data, error } = await (await db()).from('comments').delete().eq('id', id).select('id');
  if (error) return explain(error);
  return data.length ? {} : fail('You can’t delete this comment.');
}

export async function savePost(_: FormState, form: FormData): Promise<FormState> {
  const body = text(form, 'body');
  if (body.length > 1000) return fail('Keep your update under 1,000 characters.');
  if (!isLive) return PREVIEW;
  const me = await myId();
  if (!me) return SIGN_IN;
  const photos = form.getAll('photos').map(String).filter((p) => p.startsWith(`${me}/`)).slice(0, 8);
  const mineOnly = (name: string) => { const path = text(form, name); return path.startsWith(`${me}/`) ? path : null; };
  const video = mineOnly('video');
  const poster = mineOnly('poster');
  if (video && !poster) return fail('We couldn’t read that video. Remove it and add it again.');
  if (!body && !photos.length && !video) return fail('Write something, or add a photo or a video first.');
  const tagged = text(form, 'tagged');
  const id = formId(form);
  const { error } = await (await db()).from('posts')
    .insert({ id, body, photos: video ? [] : photos, video, poster, tagged_id: isId(tagged) ? tagged : null });
  if (error && !(await alreadyMine('posts', id, error.code))) return explain(error);
  revalidatePath('/', 'layout');
  redirect(video ? '/reels' : '/');
}

export async function deletePost(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  const client = await db();
  const { data, error } = await client.from('posts').delete().eq('id', text(form, 'id')).eq('kind', 'update').select('photos, video, poster').maybeSingle();
  if (error) return explain(error);
  if (!data) return fail('You can’t delete this post.');
  const pictures = data.poster ? [...data.photos, data.poster] : data.photos;
  if (pictures.length) await client.storage.from('photos').remove(pictures);
  if (data.video) await client.storage.from('videos').remove([data.video]);
  revalidatePath('/', 'layout');
  redirect('/account');
}

export async function markSeen() {
  const id = await myId();
  if (!isLive || !id) return;
  await (await db()).from('alerts').update({ seen: true }).eq('user_id', id).eq('seen', false);
}

export async function setBlock(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  if (!(await myId())) return SIGN_IN;
  const blocked_id = text(form, 'person');
  const table = (await db()).from('blocks');
  const { error } = form.get('on') === '1' ? await table.insert({ blocked_id }) : await table.delete().eq('blocked_id', blocked_id);
  if (error && error.code !== '23505') return explain(error);
  revalidatePath('/', 'layout');
  return done(form.get('on') === '1' ? 'Blocked. Neither of you can message the other.' : 'Unblocked.');
}

export async function addReview(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  if (!(await myId())) return SIGN_IN;
  const rating = Number(form.get('rating'));
  const body = text(form, 'body');
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail('Choose a rating from 1 to 5.');
  if (body.length < 10 || body.length > 1000) return fail('Write 10 to 1,000 characters about how it went.');
  const { error } = await (await db()).from('reviews').insert({ seller_id: text(form, 'person'), rating, body });
  if (error?.code === '23505') return fail('You have already reviewed this person.');
  if (error) return explain(error);
  revalidatePath('/', 'layout');
  return done('Review posted.');
}

export async function sendReport(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  if (!(await myId())) return fail('Sign in to send a report.');
  const reason = text(form, 'reason');
  if (!Object.hasOwn(REPORT_REASONS, reason)) return fail('Choose a reason.');
  const column = ({ listing: 'listing_id', request: 'request_id', profile: 'profile_id', post: 'post_id', comment: 'comment_id' } as const)[text(form, 'kind')];
  if (!column) return fail('Choose what to report.');
  const { error } = await (await db()).from('reports')
    .insert({ [column]: text(form, 'target'), reason, details: text(form, 'details').slice(0, 1000) });
  if (error) return explain(error);
  return done('Report sent. Thank you, we will look into it.');
}

export async function teamAction(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  const { error } = await (await db()).rpc('team_action', {
    action: text(form, 'action'), target: text(form, 'target'), yes: form.get('yes') === '1',
  });
  if (error) return explain(error);
  revalidatePath('/', 'layout');
  return done('Done.');
}

// Deals --------------------------------------------------------------------------------

export async function proposeDeal(_: FormState, form: FormData): Promise<FormState> {
  const title = text(form, 'title');
  const amount = toAmount(text(form, 'amount'));
  const currency = form.get('currency');
  const terms = text(form, 'terms');
  const when = text(form, 'starts_at');
  if (title.length < 3 || title.length > 120) return fail('Say what the deal is for in 3 to 120 characters.');
  if (amount === null || Number.isNaN(amount)) return fail('Write the agreed price as a whole number, like 250,000.');
  if (!isCurrency(currency)) return fail('Choose the currency.');
  if (terms.length > 1000) return fail('Keep the terms under 1,000 characters.');
  if (when && !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(when)) return fail('Check the date and time.');
  if (!isLive) return PREVIEW;
  if (!(await myId())) return SIGN_IN;
  const listing = text(form, 'listing');
  const other = text(form, 'other');
  if (!isId(other)) return fail('That person is no longer on Portal.');
  // Sending the form again after a lost connection opens the deal that did arrive.
  const { data: same } = await (await db()).from('deals').select('id').eq('proposed_by', (await myId()) ?? '').eq('status', 'proposed')
    .eq('title', title).eq('amount', amount).gt('created_at', new Date(Date.now() - 600_000).toISOString())
    .or(`seller_id.eq.${other},buyer_id.eq.${other}`).limit(1).maybeSingle();
  if (same) redirect(`/deals/${same.id}`);
  const { data, error } = await (await db()).rpc('propose_deal', {
    other, i_sell: form.get('side') === 'sell', listing: isId(listing) ? listing : null,
    title, amount, currency, terms, starts_at: when || null,
  });
  if (error?.code === '42501') return fail('You can record a deal once you have both written, and only for the seller’s own listing.');
  if (error) return explain(error);
  revalidatePath('/', 'layout');
  redirect(`/deals/${data}`);
}

export async function answerDeal(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  if (!(await myId())) return SIGN_IN;
  const { error } = await (await db()).rpc('answer_deal', { deal: text(form, 'deal'), answer: text(form, 'answer') });
  if (error?.code === '42501') return fail('This deal has changed. Reload the page to see where it stands.');
  if (error) return explain(error);
  revalidatePath('/', 'layout');
  return done('Saved. We have told the other person.');
}

// Saved searches, emails and visits --------------------------------------------------------

export async function saveSearch(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  if (!(await myId())) return SIGN_IN;
  const country = isCountry(form.get('country')) ? String(form.get('country')) : null;
  const min = toAmount(text(form, 'min')), max = toAmount(text(form, 'max'));
  const currency = form.get('currency');
  const values = {
    words: text(form, 'q').slice(0, 100), categories: form.getAll('categories').filter(isCategory), country,
    city: country ? toPlace(text(form, 'city')) : '', area: country ? toPlace(text(form, 'area')) : '',
    min_price: Number.isNaN(min) ? null : min, max_price: Number.isNaN(max) ? null : max, currency: isCurrency(currency) ? currency : null,
  };
  if (!values.words && !values.categories.length && !values.country) return fail('Choose a kind, a country or a word first. Otherwise every new listing would alert you.');
  const client = await db();
  const { error } = await client.from('saved_searches').insert(values);
  if (error?.code === '23505') return done('You have already saved this search.');
  if (error) return explain(error);
  revalidatePath('/account/searches');
  return done('Saved. New matches will show under Activity.');
}
export async function deleteSearch(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  const { error } = await (await db()).from('saved_searches').delete().eq('id', text(form, 'id'));
  if (error) return explain(error);
  revalidatePath('/account/searches');
  return done('Search deleted.');
}

export async function setEmails(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  const user_id = await myId();
  if (!user_id) return SIGN_IN;
  const kind = form.get('kind') === 'weekly' ? 'weekly' : 'matches';
  const on = form.get('on') === '1';
  const table = (await db()).from('email_choices');
  const choice: { matches?: boolean; weekly?: boolean } = kind === 'weekly' ? { weekly: on } : { matches: on };
  const { data, error } = await table.update(choice).eq('user_id', user_id).select('user_id');
  const made = error || data.length ? { error } : await table.insert(choice);
  if (made.error) return explain(made.error);
  revalidatePath('/account', 'layout');
  return done(on ? 'Emails are on.' : 'Emails are off.');
}

/** Counts one visit to a seller's page. Nothing that names the visitor is kept. */
export async function noteVisit(seller: string, listing: string | null) {
  if (!isLive || (await myChoice()) !== 'yes' || !isId(seller) || (listing !== null && !isId(listing))) return;
  const visitor = await visitorCode();
  if (visitor) await (await db()).rpc('note_visit', { seller, listing, visitor });
}
export async function checkIn() {
  if (isLive && (await myChoice()) === 'yes' && (await myId())) await (await db()).rpc('check_in');
}

// Menus ---------------------------------------------------------------------------------------

export async function saveMenu(_: FormState, form: FormData): Promise<FormState> {
  const title = text(form, 'title');
  const note = text(form, 'note');
  const currency = form.get('currency');
  const rawPhone = text(form, 'phone');
  const country = form.get('country');
  const phone = rawPhone ? toPhone(rawPhone, isCountry(country) ? country : null) : null;
  if (title.length < 2 || title.length > 60) return fail('Write the name of your place in 2 to 60 characters.');
  if (note.length > 200) return fail('Keep the note under 200 characters.');
  if (!isCurrency(currency)) return fail('Choose the currency.');
  if (rawPhone && !phone) return fail('Write the WhatsApp number with its country code, like +234 803 123 4567.');
  if (!isLive) return PREVIEW;
  const owner = await myId();
  if (!owner) return SIGN_IN;
  const values = { title, note, currency, phone, is_open: form.get('is_open') === 'on' };
  const table = (await db()).from('menus');
  const { data, error } = await table.update(values).eq('owner_id', owner).select('owner_id');
  const made = error || data.length ? { error } : await table.insert(values);
  if (made.error) return explain(made.error);
  revalidatePath('/account/menu');
  return done('Menu saved.');
}
export async function addMenuItem(_: FormState, form: FormData): Promise<FormState> {
  const name = text(form, 'name');
  const price = toAmount(text(form, 'price'));
  if (name.length < 2 || name.length > 80) return fail('Write the item’s name in 2 to 80 characters.');
  if (price === null || Number.isNaN(price)) return fail('Write the price as a whole number, like 2,500.');
  if (!isLive) return PREVIEW;
  if (!(await myId())) return SIGN_IN;
  const { error } = await (await db()).from('menu_items')
    .insert({ name, price, section: text(form, 'section').slice(0, 40), about: text(form, 'about').slice(0, 200) });
  if (error?.code === '23503') return fail('Save the menu’s name first, then add items.');
  if (error) return explain(error);
  revalidatePath('/account/menu');
  return done('Added.');
}
export async function changeMenuItem(_: FormState, form: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  if (!(await myId())) return SIGN_IN;
  const table = (await db()).from('menu_items');
  const id = text(form, 'id');
  const { error } = form.get('do') === 'delete' ? await table.delete().eq('id', id) : await table.update({ available: form.get('do') === 'show' }).eq('id', id);
  if (error) return explain(error);
  revalidatePath('/account/menu');
  return {};
}

// Cookie choice, surveys and plans ---------------------------------------------------------------

/** Remembers the answer for six months. Saying no also removes the counting cookie. */
/** Remembers where somebody is looking. Nothing chosen means everywhere. */
export async function choosePlace(form: FormData) {
  const place = toPlaceChoice({ country: form.get('country'), city: form.get('city'), area: form.get('area') }) ?? {};
  (await cookies()).set(PLACE, writePlace(place), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 365 });
}

export async function chooseCookies(yes: boolean) {
  const store = await cookies();
  const shape = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 182 } as const;
  store.set(CHOICE, yes ? 'yes' : 'no', shape);
  if (!yes) store.delete(VISITOR);
  else if (!store.get(VISITOR)) store.set(VISITOR, crypto.randomUUID(), shape);
}

/** One answer about something we might build. No account, address or cookie is sent with it. */
export async function answerDoor(door: string, answer: string): Promise<FormState> {
  if (!isDoor(door) || !Object.hasOwn(ANSWERS, answer)) return fail('Choose an answer.');
  return (await record('interest_answered', crypto.randomUUID(), { door, answer })) ? {} : fail('That didn’t send. Try again.');
}
export async function openedDoor(door: string) {
  const id = (await cookies()).get(VISITOR)?.value;
  if (id && isDoor(door) && (await myChoice()) === 'yes') await record('interest_opened', id, { door });
}
export async function answerReady(_: FormState, form: FormData): Promise<FormState> {
  const answers: Record<string, string> = {};
  for (const question of Object.keys(READY) as Ready[]) {
    const value = form.get(question);
    if (!isAnswer(question, value)) return fail(`Answer “${READY[question].ask}”`);
    answers[question] = value;
  }
  return (await record('ready_answered', crypto.randomUUID(), answers)) ? done('Thank you. Your answer has been counted.') : fail('That didn’t send. Check your connection and try again.');
}

export async function stopFromLink(_: FormState, form: FormData): Promise<FormState> {
  return (await stopEmails(text(form, 'p'), text(form, 'k'), text(form, 's'))) ? done('Done. These emails have stopped.') : fail('This link doesn’t work any more. Sign in and turn emails off in your account.');
}

export async function cancelPlan(_: FormState, __: FormData): Promise<FormState> {
  if (!isLive) return PREVIEW;
  const user_id = await myId();
  if (!user_id) return SIGN_IN;
  const { data, error } = await (await db()).from('subscriptions').update({ cancelled_at: new Date().toISOString() }).eq('user_id', user_id).select('renews_on');
  if (error) return explain(error);
  revalidatePath('/account/plan');
  return data.length ? done('Cancelled. You won’t be charged again.') : fail('There is nothing to cancel.');
}
