import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

// A person needs a moment to read and fill in a form. A script sends it at once, or never opened it at all.
const secret = process.env.SUPABASE_SECRET_KEY || randomBytes(32).toString('hex');
const seal = (at: string) => createHmac('sha256', secret).update(`form|${at}`).digest('base64url').slice(0, 24);

/** Goes into the form when the page is made. */
export const formOpened = (now = Date.now()) => `${now.toString(36)}.${seal(now.toString(36))}`;

/** `trap` is a field that people can't see. Only scripts fill it in. */
export function looksHuman(opened: string, trap: string, seconds = 2, now = Date.now()): 'yes' | 'fast' | 'no' {
  const [at = '', sealed = ''] = opened.split('.');
  const real = Buffer.from(seal(at)), given = Buffer.from(sealed);
  if (trap || real.length !== given.length || !timingSafeEqual(real, given)) return 'no';
  const waited = now - parseInt(at, 36);
  return waited < seconds * 1000 ? 'fast' : waited > 86_400_000 ? 'no' : 'yes';
}
