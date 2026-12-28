import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { canSplit, pieces, priceText, safePath, timeAgo, toAmount, toPhone, toTopic, whatsappUrl } from '../lib/catalog.ts';
import { clearDetails } from '../lib/video.ts';
import { passwordProblem } from '../lib/password.ts';
import { riskIn } from '../lib/risk.ts';

test('phone numbers become international', () => {
  assert.equal(toPhone('0803 123 4567'), '+2348031234567');
  assert.equal(toPhone('234 803 123 4567'), '+2348031234567');
  assert.equal(toPhone('+44 7700 900123'), '+447700900123');
  assert.equal(toPhone('12345'), null);
  assert.equal(whatsappUrl('+2348031234567', 'Hi & bye'), 'https://wa.me/2348031234567?text=Hi%20%26%20bye');
});
test('amounts accept commas and the naira sign', () => {
  assert.equal(toAmount('₦2,500,000'), 2_500_000);
  assert.equal(toAmount(''), null);
  for (const bad of ['0', '-5', '1.5', 'abc', '999999999999999']) assert.ok(Number.isNaN(toAmount(bad)), bad);
});
test('prices read naturally', () => {
  assert.equal(priceText(2_800_000, 'year'), '₦2,800,000 a year');
  assert.equal(priceText(15_000, 'job'), 'From ₦15,000 a job');
  assert.equal(priceText(null, 'total'), 'Ask for the price');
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
