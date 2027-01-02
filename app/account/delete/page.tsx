import type { Metadata } from 'next';
import Link from 'next/link';
import { deleteAccount } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { requireMe } from '@/lib/guard';

export const metadata: Metadata = { title: 'Delete my account' };

export default async function Delete() {
  await requireMe('/account/delete');
  return (
    <div className="tight page">
      <h1>Delete my account</h1>
      <p className="lead">This takes you off Portal at once, and it can’t be undone.</p>
      <div className="prose">
        <h2>What is deleted</h2>
        <ul>
          <li>Your profile, email address, phone number and sign-in</li>
          <li>Your posts, listings, requests, reels, photos and videos</li>
          <li>Your comments, likes, votes, follows and reviews</li>
          <li>Your messages, also for the people you wrote with</li>
          <li>Your saved searches, QR menu, plan and Navon chats</li>
        </ul>
        <h2>What the law makes us keep</h2>
        <p>If none of this applies to you, we delete everything. If it does, your account becomes inactive: nobody on Portal can find you, and only these records stay, locked away.</p>
        <ul>
          <li>Deals you agreed or finished, and payments, with your name and contact details: until the end of the seventh year after</li>
          <li>A confirmed identity check: five years</li>
          <li>Anything needed for an open report, a fraud case or a court order: until it is closed</li>
        </ul>
        <p>Your phone number can’t open another account afterwards. The person you dealt with keeps their receipt. <Link href="/privacy">Read more in the privacy policy</Link>.</p>
        <p>Need a record first? Print your receipts from <Link href="/deals">Deals</Link>.</p>
      </div>
      <ActionForm action={deleteAccount} className="stack">
        <label className="field"><span className="label">Your password</span><input name="password" type="password" autoComplete="current-password" required /></label>
        <label className="field"><span className="label">Type “delete” to confirm</span><input name="confirm" autoComplete="off" autoCapitalize="none" required /></label>
        <Submit className="button button-stop button-wide">Delete my account</Submit>
      </ActionForm>
      <p><Link href="/account">Keep my account</Link></p>
    </div>
  );
}
