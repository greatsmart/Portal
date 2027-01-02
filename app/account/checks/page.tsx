import type { Metadata } from 'next';
import Link from 'next/link';
import { IdentityForm, PhoneProof } from '@/components/checks';
import { HumanFields } from '@/components/human';
import { Icon } from '@/components/icons';
import { requireMe } from '@/lib/guard';
import { myAccount } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Confirm who you are' };

export default async function Checks({ searchParams }: PageProps<'/account/checks'>) {
  const person = await requireMe('/account/checks');
  const [account, { new: fresh }] = await Promise.all([myAccount(), searchParams]);
  const known = account?.identity === 'confirmed';
  return (
    <div className="narrow page">
      <h1>Confirm who you are</h1>
      <p className="lead">{fresh ? 'Welcome to Portal. ' : ''}A confirmed number lets you post, write first and make deals. An identity check adds the Checked badge and opens deals of ₦5 million and more.</p>
      <section className="section">
        <h2>1. Your phone number</h2>
        {account?.phone ? <p className="notice notice-good"><Icon name="check" />{account.phone} is confirmed.</p> : account?.phone_ok ? <p className="notice notice-good"><Icon name="check" />Confirmed. Your number is hidden from other members.</p> : <p>We text you a code. One number opens one account, so scammers can’t make hundreds.</p>}
        {account?.phone_ok ? <details className="report"><summary>{account.phone ? 'Use another number' : 'Show a number'}</summary><PhoneProof country={person.country} human={<HumanFields />} /></details>
          : <PhoneProof country={person.country} human={<HumanFields />} />}
      </section>
      <section className="section">
        <h2>2. Your identity</h2>
        {known ? <p className="notice notice-good"><Icon name="check" />Your identity is confirmed.</p>
          : account?.identity === 'waiting' ? <p className="notice">We have your photos. A person on our team will look at them. You can use Portal as normal while you wait.</p>
            : account?.minor ? <p>Identity checks are for people of 18 and over.</p> : (
              <>
                {account?.identity === 'refused' && <p className="notice notice-bad">We couldn’t confirm you from the last photos. Check that the ID is easy to read and the name matches, then send them again.</p>}
                <p>Two photos, seen only by our team. They are never shown on Portal, and we write down each time someone opens them. <Link href="/privacy#identity">How we keep them</Link></p>
                <IdentityForm />
              </>
            )}
      </section>
      <p><Link href={fresh ? '/account/profile' : '/account'}>{fresh ? 'Do this later and set up my page' : 'Back to You'}</Link></p>
    </div>
  );
}
