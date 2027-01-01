import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { isId } from './catalog';
import { SUPABASE_URL, isLive } from './supabase/config';

export type EmailKind = 'matches' | 'weekly';
const sign = (person: string, kind: string) => createHmac('sha256', process.env.CRON_SECRET ?? '').update(`stop|${person}|${kind}`).digest('base64url').slice(0, 32);

/** A link that stops one kind of email for one person without signing in. Nobody can make one for somebody else. */
export const stopQuery = (person: string, kind: EmailKind) => new URLSearchParams({ p: person, k: kind, s: sign(person, kind) }).toString();

export async function stopEmails(person: unknown, kind: unknown, signature: unknown): Promise<boolean> {
  if (!process.env.CRON_SECRET || !process.env.SUPABASE_SECRET_KEY || !isLive) return false;
  if (typeof person !== 'string' || !isId(person) || (kind !== 'matches' && kind !== 'weekly') || typeof signature !== 'string') return false;
  const [given, real] = [Buffer.from(signature), Buffer.from(sign(person, kind))];
  if (given.length !== real.length || !timingSafeEqual(given, real)) return false;
  const db = createClient(SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
  const { error } = await db.rpc('stop_emails', { person, kind });
  if (error) console.error('stop_emails', error.message);
  return !error;
}
