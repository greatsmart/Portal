import type { CookieOptions } from '@supabase/ssr';

const THIRTY_DAYS = 60 * 60 * 24 * 30;

/**
 * Settings for the sign-in cookies. Scripts on the page can't read them, they travel only over a
 * secure connection, and they end after 30 days without a visit.
 */
export const locked = (options: CookieOptions): CookieOptions => ({
  ...options,
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: options.maxAge === 0 ? 0 : THIRTY_DAYS,
});
