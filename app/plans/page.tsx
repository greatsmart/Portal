import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { PlanTerms } from '@/components/plan';
import { DoorButton } from '@/components/survey';
import { PLAN_PRICE } from '@/lib/business';
import { money } from '@/lib/places';

export const metadata: Metadata = { robots: { index: true }, title: 'Plans', description: 'Posting on Portal is free. See what a business plan could add, and what it would cost.', alternates: { canonical: '/plans' } };

const list = (items: string[]) => <ul className="plan-list">{items.map((text) => <li key={text}><Icon name="check" size={19} />{text}</li>)}</ul>;

export default function Plans() {
  return (
    <div className="narrow page">
      <h1>Posting is free</h1>
      <p className="lead">You can sell, rent and hire on Portal without paying us. A business plan is only an idea for now, and we want to know if you’d use it.</p>
      <div className="plans">
        <section className="plan">
          <h2>Free</h2>
          {list(['Listings, requests and reels', 'Messages and deals', 'Your weekly numbers', 'A QR menu or price list'])}
          <PlanTerms price="₦0" renews="Never" cancel="Nothing to cancel" />
          <Link className="button button-quiet button-wide" href="/post">Post something</Link>
        </section>
        <section className="plan">
          <h2>Business <span className="tag tag-ask">Idea, not for sale</span></h2>
          {list(['Everything in Free', 'More photos on each listing', 'Several people answering one inbox', 'Numbers for the last 12 months'])}
          <PlanTerms price={PLAN_PRICE ? `${money(PLAN_PRICE, 'NGN')} a month, nothing added` : 'Not set yet. You’ll see the full amount here first'} renews="On the same day each month. The exact date shows here before you pay" cancel="One tap in your account, any time. You keep it until the renewal date" />
          <DoorButton door="plan" className="button button-wide" />
        </section>
      </div>
      <p className="quiet">Paying never changes your reviews or adds a Checked badge. Anything paid for to be seen first would be marked as an ad.</p>
    </div>
  );
}
