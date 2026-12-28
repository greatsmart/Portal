import 'server-only';
import { redirect } from 'next/navigation';
import { me } from './data';
import { myAccount } from './supabase/server';

/** For pages that need an account. Sends people to sign in, or to enter their code, then back to where they were. */
export async function requireMe(here: string) {
  const person = await me();
  if (person) return person;
  const next = encodeURIComponent(here);
  redirect((await myAccount()) ? `/sign-in/code?next=${next}` : `/sign-in?next=${next}`);
}
