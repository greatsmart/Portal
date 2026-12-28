import assert from 'node:assert/strict';
import { test } from 'node:test';
import { priceText, safePath, timeAgo, toAmount, toPhone, whatsappUrl } from '../lib/catalog.ts';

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
