import type { Metadata } from 'next';
import Link from 'next/link';
import { Policy } from '@/components/legal';

export const metadata: Metadata = { robots: { index: true }, title: 'Refund policy', description: 'Who gives money back, and how, when something goes wrong.', alternates: { canonical: '/refunds' } };

export default function Refunds() {
  return (
    <Policy title="Refund policy" now="/refunds">
      <p>Portal takes no payments today, so there is nothing for Portal to refund. Money you pay a seller goes straight to that seller.</p>
      <h2>If you paid a seller</h2>
      <ul>
        <li>Ask the seller first, in Portal messages, so there is a record. The law may give you the right to a refund, a repair or a replacement.</li>
        <li>Before you pay, agree in the deal what happens if something is wrong, and when a deposit comes back.</li>
        <li>If the seller won’t help, use “Report” on the listing or profile. We can hide it or close the account, but we can’t take money back for you.</li>
        <li>If you think it was a scam, tell your bank and the police straight away. In Nigeria you can also complain to the Federal Competition and Consumer Protection Commission.</li>
      </ul>
      <h2>If you pay Portal one day</h2>
      <p>There is no paid plan yet. If we open one, these promises come with it:</p>
      <ul>
        <li>The full price, the next payment date and how to cancel are beside the button.</li>
        <li>You cancel in one tap in <Link href="/account/plan">your plan settings</Link>. No call, no form and no questions.</li>
        <li>After you cancel, you keep the plan until the day it would have renewed, and we don’t charge you again.</li>
        <li>If you were charged twice, or charged after you cancelled, we give the whole amount back.</li>
      </ul>
    </Policy>
  );
}
