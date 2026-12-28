import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { SAMPLE_ME } from '../sample';
import { SUPABASE_KEY, SUPABASE_URL, isLive } from './config';

export const db = cache(async () => {
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(items) {
        try {
          items.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Pages can't set cookies. proxy.ts refreshes the session instead.
        }
      },
    },
  });
});

/** The signed-in person's id, or null. The preview is seen through the eyes of a made-up member. */
export const myId = cache(async (): Promise<string | null> => {
  if (!isLive) return SAMPLE_ME;
  const { data } = await (await db()).auth.getClaims();
  return data?.claims.sub ?? null;
});
