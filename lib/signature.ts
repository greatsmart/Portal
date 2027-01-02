import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Proves that a message came from the payment company and is fresh. The header looks like "t=1760270400,v1=whk_1:9d1b…":
 * an HMAC SHA512 of the time, a dot and the exact text that arrived. See paystack.com/docs/payments/webhooks.
 */
export function isSigned(header: string | null, raw: string, secret: string, now = Date.now()): boolean {
  const parts = (header ?? '').split(',').map((part) => part.trim());
  const t = parts.find((part) => part.startsWith('t='))?.slice(2) ?? '';
  if (!secret || !/^\d{1,12}$/.test(t) || Math.abs(now / 1000 - Number(t)) > 300) return false;
  const real = createHmac('sha512', secret).update(`${t}.${raw}`).digest();
  return parts.filter((part) => part.startsWith('v1=')).some((part) => {
    const given = Buffer.from(part.slice(part.lastIndexOf(':') + 1), 'hex');
    return given.length === real.length && timingSafeEqual(given, real);
  });
}
