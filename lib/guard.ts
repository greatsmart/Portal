import 'server-only';
import { redirect } from 'next/navigation';
import { me } from './data';

/** For pages that need an account. Sends people to sign in, then back to where they were. */
export async function requireMe(here: string) {
  return (await me()) ?? redirect(`/sign-in?next=${encodeURIComponent(here)}`);
}
