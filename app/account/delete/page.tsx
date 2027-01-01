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
      <p className="lead">This removes you from our database, not only from the page. It happens at once and can’t be undone.</p>
      <div className="prose">
        <h2>What is deleted</h2>
        <ul>
          <li>Your profile, email address, phone number and sign-in</li>
          <li>Your posts, listings, requests, reels, photos and videos</li>
          <li>Your comments, likes, votes, follows and reviews</li>
          <li>Your messages and deals, also for the people you dealt with</li>
          <li>Your saved searches, QR menu, plan and Navon chats</li>
        </ul>
        <p>Need a record first? Print your receipts from <Link href="/deals">Deals</Link>.</p>
      </div>
      <ActionForm action={deleteAccount} className="stack">
        <label className="field"><span className="label">Your password</span><input name="password" type="password" autoComplete="current-password" required /></label>
        <label className="field"><span className="label">Type “delete” to confirm</span><input name="confirm" autoComplete="off" autoCapitalize="none" required /></label>
        <Submit className="button button-stop button-wide">Delete my account for good</Submit>
      </ActionForm>
      <p><Link href="/account">Keep my account</Link></p>
    </div>
  );
}
