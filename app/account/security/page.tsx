import type { Metadata } from 'next';
import Link from 'next/link';
import { signOutOthers } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { TwoStep } from '@/components/two-step';
import { teamAccess } from '@/lib/data';
import { requireMe } from '@/lib/guard';
import { isLive } from '@/lib/supabase/config';
import { db } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Sign-in and security' };

export default async function Security({ searchParams }: PageProps<'/account/security'>) {
  await requireMe('/account/security');
  const factors = isLive ? (await (await db()).auth.mfa.listFactors()).data : null;
  const on = Boolean(factors?.totp.length);
  const [team, { on: justOn }] = await Promise.all([teamAccess(), searchParams]);
  return (
    <div className="narrow page">
      <h1>Sign-in and security</h1>
      {justOn && on && <p className="notice notice-good">Two-step sign-in is on. Your other devices have been signed out.</p>}
      {team === 'needs_code' && <p className="notice">You are on the Portal team. Turn on two-step sign-in to open the team tools.</p>}
      <section className="section spaced">
        <h2>Two-step sign-in</h2>
        <p>{on
          ? 'It is on. Signing in takes your password and a code from your authenticator app.'
          : 'Add a code from your phone when you sign in. Even someone who knows your password can’t get in.'}</p>
        <TwoStep on={on} />
      </section>
      <section className="section spaced">
        <h2>Password</h2>
        <p>Use one that you don’t use on any other site.</p>
        <Link className="button button-quiet" href="/account/password">Change password</Link>
      </section>
      <section className="section spaced">
        <h2>Other devices</h2>
        <p>Used a friend’s phone or a café computer? Sign out everywhere except here.</p>
        <ActionForm action={signOutOthers}><Submit className="button button-quiet">Sign out everywhere else</Submit></ActionForm>
      </section>
    </div>
  );
}
