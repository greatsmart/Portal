import 'server-only';
import { cookies, headers } from 'next/headers';
import { admin, serverReady } from './supabase/admin';
import { db } from './supabase/server';
import { visitorIp } from './visitor-ip';

const DEVICE = 'portal_device';

/** Writes down the device, internet address and time behind a sign-in or a deal. Only the team sees it, when something looks wrong. */
export async function noteSession() {
  if (!serverReady()) return;
  const { data } = await (await db()).auth.getClaims();
  if (!data?.claims.session_id) return;
  const [store, head] = [await cookies(), await headers()];
  const known = store.get(DEVICE)?.value;
  const device = known && /^[0-9a-f-]{36}$/.test(known) ? known : crypto.randomUUID();
  store.set(DEVICE, device, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 365 });
  const { error } = await admin().rpc('note_session', { person: data.claims.sub, session: data.claims.session_id, ip: visitorIp(head) ?? '', device, agent: head.get('user-agent') ?? '' });
  if (error) console.error('session not noted', error.code);
}
