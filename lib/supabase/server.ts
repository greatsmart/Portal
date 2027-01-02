import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { SAMPLE_ME } from '../sample';
import { visitorIp } from '../visitor-ip';
import { SUPABASE_URL, isLive } from './config';
import { locked } from './cookies';
import { SUPABASE_KEY } from './key';

async function connect(key: string, extra: Record<string, string> = {}) {
  const store = await cookies();
  return createServerClient(SUPABASE_URL, key, {
    global: { headers: extra },
    cookies: {
      getAll: () => store.getAll(),
      setAll(items) {
        try {
          items.forEach(({ name, value, options }) => store.set(name, value, locked(options)));
        } catch {
          // Pages can't set cookies. proxy.ts refreshes the session instead.
        }
      },
    },
  });
}
export const db = cache(() => connect(SUPABASE_KEY));

/**
 * For signing in, joining and resetting a password. With the secret key, Supabase counts attempts by the
 * visitor's own address instead of our server's. Only `.auth` is handed out, so the key can't touch data.
 */
export async function signInDoor() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  const visitor = visitorIp(await headers());
  return (await (secret && visitor ? connect(secret, { 'sb-forwarded-for': visitor }) : db())).auth;
}

type Account = { id: string; ready: boolean; closed: boolean; phone: string | null; team: 'no' | 'needs_code' | 'yes'; minor: boolean; phone_ok: boolean; identity: 'none' | 'waiting' | 'confirmed' | 'refused' };

/** The account behind this visit, even when its two-step code hasn't been entered yet. */
export const myAccount = cache(async (): Promise<Account | null> => {
  if (!isLive) return { id: SAMPLE_ME, ready: true, closed: false, phone: null, team: 'no', minor: false, phone_ok: false, identity: 'none' };
  const client = await db();
  const { data } = await client.auth.getClaims();
  if (!data) return null;
  const { data: account, error } = await client.rpc('my_account').maybeSingle();
  if (error) throw new Error(error.message);
  return account ? { ...(account as Omit<Account, 'id'>), id: data.claims.sub } : null;
});

/** The signed-in person's id, or null. The preview is seen through the eyes of a made-up member. */
export const myId = cache(async (): Promise<string | null> => {
  const account = await myAccount();
  return account?.ready ? account.id : null;
});
