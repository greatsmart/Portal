import 'server-only';
import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { SUPABASE_KEY } from './supabase/config';
import { myId } from './supabase/server';

/**
 * A code that tells two visitors apart for one day, so a page's visitors can be counted without keeping an
 * address or setting a cookie. The day is part of it, so the same person gets a new code tomorrow.
 */
export async function visitorCode(): Promise<string | null> {
  const seen = await headers();
  const who = (await myId()) ?? `${seen.get('x-real-ip') ?? ''}|${seen.get('user-agent') ?? ''}`;
  if (/bot|crawl|spider|preview|facebookexternalhit|whatsapp/i.test(seen.get('user-agent') ?? '')) return null;
  const secret = process.env.SUPABASE_SECRET_KEY || SUPABASE_KEY;
  return createHash('sha256').update(`${secret}|${new Date().toISOString().slice(0, 10)}|${who}`).digest('hex').slice(0, 32);
}
