import Link from 'next/link';
import { isLive } from '@/lib/supabase/config';
import { myAccount } from '@/lib/supabase/server';

/** Says so before someone fills in a long form, not after. */
export async function PhoneFirst() {
  const account = isLive ? await myAccount() : null;
  return account && !account.phone_ok ? <p className="notice">Confirm your phone number before you post. It takes a minute. <Link href="/account/checks">Confirm it now</Link></p> : null;
}
