import type { Metadata } from 'next';
import Link from 'next/link';
import { cancelPlan } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { PlanTerms } from '@/components/plan';
import { myPlan } from '@/lib/data';
import { requireMe } from '@/lib/guard';
import { money } from '@/lib/places';

export const metadata: Metadata = { title: 'Your plan' };
const day = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export default async function Plan() {
  await requireMe('/account/plan');
  const plan = await myPlan();
  return (
    <div className="tight page">
      <h1>Your plan</h1>
      {plan ? (
        <>
          <PlanTerms price={`${money(plan.price, plan.currency)} a month`} renews={plan.cancelled_at ? `It doesn’t. You keep the plan until ${day(plan.renews_on)}` : `On ${day(plan.renews_on)}`} cancel={plan.cancelled_at ? 'Already cancelled' : 'One tap, below'} />
          {!plan.cancelled_at && <ActionForm action={cancelPlan}><Submit className="button button-stop button-wide">Cancel my plan</Submit></ActionForm>}
        </>
      ) : (
        <>
          <p className="lead">You’re on the free plan.</p>
          <PlanTerms price="₦0" renews="Never" cancel="Nothing to cancel" />
          <p>If you take a paid plan one day, its price, its next payment date and a Cancel button will be on this page. <Link href="/plans">See the plans</Link></p>
        </>
      )}
      <p><Link href="/refunds">Refund policy</Link></p>
    </div>
  );
}
