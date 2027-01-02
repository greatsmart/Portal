import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { canSplit, groupDigits, pieces, priceParts, priceText, safePath, timeAgo, timeShort, toAmount, toPhone, toTopic, whatsappUrl } from '../lib/catalog.ts';
import { ageFrom } from '../lib/age.ts';
import { readLook, writeLook } from '../lib/look.ts';
import { findPath, readFind } from '../lib/find.ts';
import { clearDetails } from '../lib/video.ts';
import { passwordProblem } from '../lib/password.ts';
import { readSearch, readTurns, searchPath, searchText } from '../lib/navon-prompt.ts';
import { simpleAnswer } from '../lib/navon-simple.ts';
import { forgetPerson, saveExchange } from '../lib/navon-training.ts';
import { COUNTRIES, cityKey, currencyOf, money, placeText } from '../lib/places.ts';
import { tips } from '../lib/report.ts';
import { riskIn } from '../lib/risk.ts';
import { readPlace, toPlaceChoice, writePlace } from '../lib/where.ts';
import { createHmac } from 'node:crypto';
import { plainEmail } from '../lib/email.ts';
import { isVideo, kindOf } from '../lib/files-inside.ts';
import { formOpened, looksHuman } from '../lib/human.ts';
import { tooMany } from '../lib/pace.ts';
import { readPhone } from '../lib/phone-check.ts';
import { isSigned } from '../lib/signature.ts';
import { socialLink } from '../lib/social.ts';

test('phone numbers become international', () => {
  assert.equal(toPhone('0803 123 4567', 'NG'), '+2348031234567');
  assert.equal(toPhone('234 803 123 4567', 'NG'), '+2348031234567');
  assert.equal(toPhone('+44 7700 900123'), '+447700900123');
  assert.equal(toPhone('+44 7700 900123', 'NG'), '+447700900123');
  assert.equal(toPhone('024 412 3456', 'GH'), '+233244123456');
  assert.equal(toPhone('(212) 555-0123', 'US'), '+12125550123');
  assert.equal(toPhone('0803 123 4567'), null, 'a home number needs a country');
  assert.equal(toPhone('12345'), null);
  assert.equal(whatsappUrl('+2348031234567', 'Hi & bye'), 'https://wa.me/2348031234567?text=Hi%20%26%20bye');
});
test('amounts accept commas and the naira sign', () => {
  assert.equal(toAmount('₦2,500,000'), 2_500_000);
  assert.equal(toAmount('KES 5 000'), 5000);
  assert.equal(toAmount('$1,200'), 1200);
  assert.equal(toAmount(''), null);
  for (const bad of ['0', '-5', '1.5', 'abc', '999999999999999']) assert.ok(Number.isNaN(toAmount(bad)), bad);
});
test('prices read naturally', () => {
  assert.equal(priceText(2_800_000, 'year', 'NGN'), '₦2,800,000 a year');
  assert.equal(priceText(15_000, 'job', 'KES'), 'From KES 15,000 a job');
  assert.equal(priceText(null, 'total', 'NGN'), 'Ask for the price');
});
test('sign-in only returns people to this site', () => {
  assert.equal(safePath('/listing/1?a=b'), '/listing/1?a=b');
  for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', '/\t/evil.com', undefined]) assert.equal(safePath(bad), '/account');
});
test('times are in plain words', () => {
  const now = Date.parse('2026-12-28T12:00:00Z');
  assert.equal(timeAgo('2026-12-28T11:59:40Z', now), 'just now');
  assert.equal(timeAgo('2026-12-28T11:00:00Z', now), '1 hour ago');
  assert.equal(timeAgo('2026-12-20T12:00:00Z', now), '8 days ago');
});
test('tags are found, and email addresses are left alone', () => {
  const tags = (text: string) => pieces(text).filter((p) => p.kind !== 'text').map((p) => p.text);
  assert.deepEqual(tags('Hi @ada-n, see #housetour!'), ['@ada-n', '#housetour']);
  assert.deepEqual(tags('mail me@example.com or @@ada'), []);
  assert.equal(pieces('Hi @ada-n, see #housetour!').map((p) => p.text).join(''), 'Hi @ada-n, see #housetour!');
});
test('a topic from a web address is plain words only', () => {
  assert.equal(toTopic('HouseTour'), 'housetour');
  for (const bad of ['a', 'a|b', '.*', 'x)(', undefined, ['ab']]) assert.equal(toTopic(bad), undefined);
});
test('only rent with a price can be split', () => {
  assert.ok(canSplit({ category: 'homes_rent', price: 900_000 }));
  assert.ok(!canSplit({ category: 'homes_sale', price: 900_000 }));
  assert.ok(!canSplit({ category: 'roommates', price: null }));
});
test('video details are blanked without moving anything else', () => {
  const box = (name: string, ...inside: Uint8Array[]) => {
    const body = Buffer.concat(inside);
    const head = Buffer.alloc(8);
    head.writeUInt32BE(body.length + 8);
    head.write(name, 4, 'latin1');
    return Buffer.concat([head, body]);
  };
  const place = Buffer.from('+04.8156+007.0498/');
  const film = box('mdat', Buffer.from('udta stays in the film'));
  const file = new Uint8Array(Buffer.concat([
    box('ftyp', Buffer.from('isom')), box('moov', box('mvhd', Buffer.alloc(12)), box('trak', box('udta', place)), box('udta', box('\xa9xyz', place))), film,
  ]));
  const size = file.length;
  assert.equal(clearDetails(file), true);
  assert.equal(file.length, size);
  assert.ok(!Buffer.from(file).includes(place));
  assert.ok(Buffer.from(file).subarray(-film.length).equals(film));
  assert.equal(clearDetails(new Uint8Array(Buffer.from('this is not a video file'))), false);
});

test('chat warns about codes and quick payment, and leaves normal messages alone', () => {
  for (const bad of ['Send me the code you received', 'what is your OTP', 'Pay the inspection fee now before someone else takes it',
    'Transfer to 0123456789 GTB', '012 345 6789 Opay', 'I accept gift cards', 'share your BVN']) assert.ok(riskIn(bad), bad);
  for (const fine of ['Is it still available?', 'I can come today at 4', 'The price is ₦900,000 a year', 'Call me on 08031234567',
    'You can pay after the inspection', 'The post code is not needed', 'The laptop has 8 GB memory']) assert.equal(riskIn(fine), null, fine);
});

test('weak and leaked passwords are refused', async (t) => {
  const leaked = createHash('sha1').update('correct horse battery').digest('hex').toUpperCase();
  let sent = '';
  t.mock.method(globalThis, 'fetch', async (url: string) => { sent = url; return new Response(`${leaked.slice(5)}:12\r\n${'0'.repeat(35)}:0`); });
  assert.ok(await passwordProblem('short'));
  assert.ok(await passwordProblem('aaaaaaaaaaaa'));
  assert.ok(await passwordProblem('chinedu2026', ['Chinedu Ok']));
  assert.match((await passwordProblem('correct horse battery'))!, /leak/);
  assert.ok(sent.endsWith(`/${leaked.slice(0, 5)}`), 'only five characters leave the server');
  assert.equal(await passwordProblem('mango river lamp seven'), null);
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('down'); });
  assert.equal(await passwordProblem('correct horse battery'), null);
});

test('cities match however they are typed, and every country is complete', () => {
  assert.equal(cityKey(' Bogotá '), cityKey('BOGOTA'));
  assert.equal(cityKey('Port-Harcourt'), 'port harcourt');
  assert.ok(COUNTRIES.length > 190);
  assert.equal(new Set(COUNTRIES.map((c) => c.code)).size, COUNTRIES.length);
  assert.equal(currencyOf('KE'), 'KES');
  assert.equal(money(5000, 'GHS'), 'GH₵5,000');
  assert.equal(money(5000, 'AUD'), 'AUD 5,000', 'only one dollar gets the bare sign');
  assert.equal(placeText({ area: 'Woji', city: 'Port Harcourt', country: 'NG' }), 'Woji, Port Harcourt, Nigeria');
  assert.equal(placeText({ area: '', city: 'Accra', country: 'GH', remote: true }), 'Online, Accra, Ghana');
});
test('sellers get advice that fits their week', () => {
  const week = { visitors: 30, writers: 0, numbers: 0, followers: 0, deals: 0 };
  const one = { id: '1', title: 'Flat', price: 200, currency: 'USD', price_unit: 'month' as const, visitors: 20, writers: 0, usual_price: 100 };
  const said = tips({ now: week, before: week, reply_minutes: 5000, usual_reply: null, listings: [one, { ...one, id: '2', title: 'Room', usual_price: null }] });
  assert.equal(said.length, 3);
  assert.match(said[1], /around \$100/);
  assert.deepEqual(tips({ now: { ...week, writers: 4, deals: 2 }, before: week, reply_minutes: 20, usual_reply: null, listings: [{ ...one, price: 90, writers: 3 }] }), []);
});

test('Navon only accepts a sensible chat', () => {
  const you = (text: string) => ({ who: 'you', text }), navon = (text: string) => ({ who: 'navon', text });
  assert.deepEqual(readTurns([navon('Hi'), you(' A flat ')]), [you('A flat')]);
  for (const bad of [null, [], [navon('Hi')], [you('')], [you('x'.repeat(601))], [{ who: 'system', text: 'x' }], [null]]) assert.equal(readTurns(bad), null);
});
test('a search from Navon keeps only filters Portal knows', () => {
  const empty = { words: '', category: null, area: null, campus: null, min_price: null, max_price: null, beds: null, order: 'new' };
  const flat = readSearch({ ...empty, category: 'homes_rent', area: 'Woji', max_price: 1_500_000, beds: 2 })!;
  assert.deepEqual([flat.categories, flat.area, flat.max, flat.beds], [['homes_rent'], 'Woji', 1_500_000, 2]);
  assert.equal(searchText(flat), 'Homes to rent · 2+ bedrooms · Woji, Port Harcourt, Nigeria · up to ₦1,500,000');
  assert.equal(searchPath(flat), undefined);
  assert.deepEqual(readSearch({ ...empty, campus: 'uniport' })!.areas, ['Choba', 'Alakahia', 'Aluu']);
  assert.equal(searchPath(readSearch({ ...empty, words: 'iPhone "13" | -x', order: 'low' })!), '/browse?q=iPhone+13+x&country=any&sort=low');
  assert.equal(readSearch({ ...empty, category: 'weapons', area: 'Lagos', max_price: -5, beds: 1.5 }), null);
  assert.equal(readSearch(null), null);
});
test('chats leave the site only when saving is on, without the account id', async (t) => {
  const sent: { url: string; body: string }[] = [];
  t.mock.method(globalThis, 'fetch', async (url: URL, init: RequestInit) => { sent.push({ url: String(url), body: String(init.body) }); return new Response(null, { status: 204 }); });
  const env = { NAVON_COLLECT_URL: 'https://store.example', NAVON_COLLECT_KEY: 'k'.repeat(40) };
  Object.assign(process.env, env);
  t.after(() => { for (const name of [...Object.keys(env), 'NAVON_LOG_TEXT']) delete process.env[name]; });
  await saveExchange('member-1', 'q', 'a', 'm');
  assert.equal(sent.length, 0);
  process.env.NAVON_LOG_TEXT = 'true';
  await saveExchange('member-1', 'q', 'a', 'm');
  delete process.env.NAVON_LOG_TEXT;
  await forgetPerson('member-1');
  assert.deepEqual(sent.map((s) => s.url), ['https://store.example/navon/training', 'https://store.example/navon/training/forget']);
  assert.ok(!sent.some((s) => s.body.includes('member-1')));
  assert.equal(JSON.parse(sent[0].body).person, JSON.parse(sent[1].body).person);
});

test('Navon still searches without AI', () => {
  const ask = (...said: string[]) => {
    const found = simpleAnswer(said.map((text) => ({ who: 'you', text }))).search;
    return found && searchText(found);
  };
  const cases: [string, string | null][] = [
    ['A two-bedroom flat in Woji under 1.5 million', 'Homes to rent · 2+ bedrooms · Woji, Port Harcourt, Nigeria · up to ₦1,500,000'],
    ['A room near UNIPORT', 'Homes to rent or Roommates · Choba, Alakahia, Aluu, Port Harcourt, Nigeria'],
    ['Somebody to repair my phone screen', 'Tech repairs'],
    ['used laptop under 400k', 'Gadgets · “laptop” · up to ₦400,000'],
    ['43 inch TV', 'Gadgets · “tv”'],
    ['I need a plumber in trans amadi', 'Home repairs · Trans-Amadi, Port Harcourt, Nigeria'],
    ['car with driver between 50k and 100k', 'Car hire · from ₦50,000 · up to ₦100,000'],
    ['my AC is not cooling', 'AC and equipment'],
    ['mechanic at Diobu', 'Car repairs · Diobu, Port Harcourt, Nigeria'],
    ['I want to buy a duplex', 'Homes for sale · “duplex”'],
    ['land above ₦20,000,000', 'Land · from ₦20,000,000'],
    ['roommate close to RSU', 'Roommates · Nkpolu, Diobu, Ada George, Port Harcourt, Nigeria'],
    ['maths tutor in Accra under 200', 'Tutors · Accra, Ghana'], ['a flat in Nairobi under 50k', 'Homes to rent · Nairobi, Kenya · up to KES 50,000'],
    ['laptop under $300', 'Gadgets · “laptop” · up to $300'],
    ['hello', null], ['how do I sell my phone', null], ['the seller says I should pay now', null],
  ];
  for (const [said, expected] of cases) assert.equal(ask(said), expected, said);
  assert.equal(ask('a flat in Woji under 2m', 'make it under 900k'), 'Homes to rent · Woji, Port Harcourt, Nigeria · up to ₦900,000');
  assert.equal(ask('a flat in Woji under 2m', 'a laptop'), 'Gadgets · “laptop”');
});

test('age: under 13 stops, teenagers keep one month, adults keep nothing', () => {
  const today = new Date('2027-01-01T12:00:00Z');
  assert.deepEqual(ageFrom('2014-01-02', today), { is: 'child' });
  assert.deepEqual(ageFrom('2014-01-01', today), { is: 'teen', adultFrom: '2032-02-01' });
  assert.deepEqual(ageFrom('2009-01-02', today), { is: 'teen', adultFrom: '2027-02-01' });
  assert.deepEqual(ageFrom('2009-01-01', today), { is: 'adult' });
  for (const wrong of ['', '2001-02-30', '2030-01-01', '1800-01-01', '20-01-01']) assert.deepEqual(ageFrom(wrong, today), { is: 'wrong' });
});

test('service and area addresses open only real pages', () => {
  const path = findPath('homes_rent', 'Woji');
  assert.deepEqual(readFind(path.split('/').slice(2)), { kind: 'homes_rent', area: 'Woji' });
  assert.equal(readFind(['homes', 'nowhere']), null);
  assert.equal(readFind([...path.split('/').slice(2), 'extra']), null);
});

test('prices read easily, while typing and on a card', () => {
  assert.equal(groupDigits('1500000'), '1,500,000');
  assert.equal(groupDigits('1,5000'), '15,000');
  assert.equal(groupDigits('007'), '7');
  assert.equal(groupDigits('1.5m'), '1.5m');
  assert.deepEqual(priceParts(2_800_000, 'year', 'NGN'), ['₦2,800,000', '/ year']);
  assert.deepEqual(priceParts(385_000, 'total', 'NGN'), ['₦385,000', '']);
  assert.deepEqual(priceParts(null, 'job', 'NGN'), ['Ask for the price', '']);
  const ago = (minutes: number) => timeShort(new Date(Date.now() - minutes * 60_000).toISOString());
  assert.deepEqual([ago(37), ago(125), ago(3 * 1440 + 5), ago(70 * 1440)], ['37m ago', '2h ago', '3d ago', '2mo ago']);
});

test('the place somebody looks in survives being saved, and nonsense means everywhere', () => {
  const woji = { country: 'NG', city: 'Port Harcourt', area: 'Woji' };
  assert.deepEqual(readPlace(writePlace(woji)), woji);
  assert.deepEqual(readPlace(writePlace({})), {});
  assert.deepEqual(readPlace('XX|Nowhere|"); drop'), {});
  assert.equal(toPlaceChoice({ country: 'NG', area: 'Woji' })?.area, undefined);
  assert.equal(toPlaceChoice({ country: 'NG', city: 'Port|"Harcourt' })?.city, 'PortHarcourt');
});

test('one inbox has one form', () => {
  for (const email of ['Ada.Obi@Gmail.com', 'a.d.a.obi+portal@gmail.com', 'adaobi@googlemail.com ', 'adaobi+x+y@GMAIL.com']) assert.equal(plainEmail(email), 'adaobi@gmail.com');
  assert.equal(plainEmail(' Ada.Obi+1@Yahoo.com'), 'ada.obi+1@yahoo.com', 'other services may treat these as different people');
});
test('only real mobile numbers from countries we text', () => {
  const ng = ['NG'];
  assert.deepEqual(readPhone('0803 123 4567', 'NG', ng), { phone: '+2348031234567' });
  assert.deepEqual(readPhone('234 (0)803 123 4567', 'NG', ng), { phone: '+2348031234567' });
  assert.deepEqual(readPhone('+234 803 123 4567', null, ng), { phone: '+2348031234567' });
  assert.deepEqual(readPhone('0803 123 456', 'NG', ng), { no: 'wrong' });
  assert.deepEqual(readPhone('0700 123 45678', 'NG', ng), { no: 'not_mobile' });
  assert.deepEqual(readPhone('+44 7400 123456', null, ng), { no: 'country' });
  assert.deepEqual(readPhone('+44 7400 123456', null, ['NG', 'GB']), { phone: '+447400123456' });
  assert.deepEqual(readPhone('+44 56 1234 5678', null, ['GB']), { no: 'not_mobile' }, 'internet number');
});
test('a file is what its bytes say, not what its name says', () => {
  const bytes = (...parts: (string | number[])[]) => new Uint8Array(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)));
  const box = (name: string, inside = '') => bytes([0, 0, 0, 8 + inside.length], name, inside);
  const join = (...all: Uint8Array[]) => new Uint8Array(all.flatMap((a) => [...a]));
  assert.equal(kindOf(bytes('<html><script>alert(1)</script>')), null);
  assert.equal(kindOf(bytes('<?php system($_GET[0]);')), null);
  assert.equal(kindOf(bytes('<svg onload=alert(1)>')), null);
  assert.equal(kindOf(bytes([0x89], 'PNG\r\n\x1a\n')), 'png');
  const good = join(box('ftyp', 'isom0000'), box('moov', 'xxhdlrvidexx'), box('mdat', 'data'));
  assert.equal(isVideo(good), true);
  assert.equal(isVideo(join(good, bytes('<script>alert(1)</script>'))), false, 'something hidden after the end');
  assert.equal(isVideo(join(box('ftyp', 'isom0000'), box('mdat', 'data'))), false);
  assert.equal(isVideo(join(box('ftyp', 'isom0000'), box('moov', 'sound'), box('mdat', 'data'))), false);
});
test('a person needs a moment, and a script gives itself away', () => {
  const now = Date.now(), opened = formOpened(now);
  assert.equal(looksHuman(opened, '', 2, now + 9000), 'yes');
  assert.equal(looksHuman(opened, '', 2, now + 300), 'fast');
  assert.equal(looksHuman(opened, 'http://spam', 2, now + 9000), 'no');
  assert.equal(looksHuman(`${(now - 60_000).toString(36)}.${opened.split('.')[1]}`, '', 2, now), 'no', 'a made-up time');
  assert.equal(looksHuman('', '', 2, now), 'no');
  assert.equal(looksHuman(opened, '', 2, now + 90_000_000), 'no');
});
test('only fresh messages signed by the payment company count', () => {
  const now = 1_760_270_400_000, raw = '{"event":"charge.success"}', secret = 'whsec_test';
  const sign = (t: number, text = raw, key = secret) => `t=${t},v1=whk_1:${createHmac('sha512', key).update(`${t}.${text}`).digest('hex')}`;
  const t = now / 1000;
  assert.equal(isSigned(sign(t), raw, secret, now), true);
  assert.equal(isSigned(`${sign(t, raw, 'old')},${sign(t).split(',')[1]}`, raw, secret, now), true, 'two keys while changing them');
  assert.equal(isSigned(sign(t), raw.replace('success', 'sucess'), secret, now), false);
  assert.equal(isSigned(sign(t, raw, 'wrong'), raw, secret, now), false);
  assert.equal(isSigned(sign(t - 301), raw, secret, now), false, 'an old message sent again');
  assert.equal(isSigned(sign(t), raw, '', now), false);
  assert.equal(isSigned(null, raw, secret, now), false);
});
test('links come only from sites we know, without tracking', () => {
  assert.deepEqual(socialLink('Look! https://www.tiktok.com/@ada/video/123?is_from_webapp=1&_r=1 wow'), { url: 'https://www.tiktok.com/@ada/video/123', site: 'TikTok' });
  assert.equal(socialLink('https://www.youtube.com/watch?v=abc&si=track')?.url, 'https://www.youtube.com/watch?v=abc');
  assert.equal(socialLink('instagram.com/p/abc/')?.site, 'Instagram');
  for (const bad of ['https://tiktok.com.evil.com/a', 'https://evil.com/?u=https://tiktok.com/a', 'javascript:alert(1)', 'http://127.0.0.1/tiktok.com', 'https://a@evil.com/x.com/']) assert.equal(socialLink(bad), null, bad);
});
test('requests from one address are slowed, others are not', () => {
  const now = Date.now();
  const first = Array.from({ length: 6 }, () => tooMany('a', 5, 10, now));
  assert.deepEqual(first, [false, false, false, false, false, true]);
  assert.equal(tooMany('b', 5, 10, now), false);
  assert.equal(tooMany('a', 5, 10, now + 11_000), false);
});

test('colours follow the device until someone chooses, and an old choice is let go', () => {
  assert.deepEqual(readLook(), { theme: 'auto', text: 'normal' });
  assert.deepEqual(readLook('light.large'), { theme: 'auto', text: 'large' });
  assert.deepEqual(readLook(writeLook({ theme: 'dark', text: 'huge' })), { theme: 'dark', text: 'huge' });
});
