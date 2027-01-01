import type { Metadata } from 'next';
import Link from 'next/link';
import { JoinForm } from '@/components/join-form';
import { safePath } from '@/lib/catalog';
import { isLive } from '@/lib/supabase/config';

export const metadata: Metadata = { title: 'Join Portal' };

export default async function Join({ searchParams }: PageProps<'/join'>) {
  const to = safePath((await searchParams).next, '/account/profile');
  return (
    <div className="tight page">
      <h1>Join Portal</h1>
      <p className="lead">One free account to buy, rent, hire and sell.</p>
      {!isLive && <p className="notice">Sign-up isn’t open yet. You can try these steps, or <Link href="/ready">tell us you’re ready</Link> in four taps.</p>}
      <JoinForm next={to === '/account' ? '/account/profile' : to} />
      <p>Already a member? <Link href={`/sign-in?next=${encodeURIComponent(to)}`}>Sign in</Link></p>
    </div>
  );
}
