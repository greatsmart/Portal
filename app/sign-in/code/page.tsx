import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { enterCode, signOut } from '@/app/actions';
import { CodeField } from '@/components/two-step';
import { ActionForm, Submit } from '@/components/form';
import { safePath } from '@/lib/catalog';
import { isLive } from '@/lib/supabase/config';
import { db, myAccount } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Enter your code' };

export default async function EnterCode({ searchParams }: PageProps<'/sign-in/code'>) {
  const next = safePath((await searchParams).next);
  const account = await myAccount();
  if (account?.ready) redirect(next);
  const level = isLive && account ? (await (await db()).auth.mfa.getAuthenticatorAssuranceLevel()).data : null;
  if (level?.nextLevel !== 'aal2') redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  return (
    <div className="tight page">
      <h1>Enter your code</h1>
      <p className="lead">Open your authenticator app and type the 6 numbers it shows for Portal.</p>
      <ActionForm action={enterCode} className="stack">
        <input type="hidden" name="next" value={next} />
        <CodeField />
        <Submit className="button button-wide">Continue</Submit>
      </ActionForm>
      <p>Lost your phone? Contact the Portal team. We confirm who you are before we let you back in.</p>
      <form action={signOut}><button className="link-button">Use a different account</button></form>
    </div>
  );
}
