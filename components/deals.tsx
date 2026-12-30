import Link from 'next/link';
import { answerDeal, proposeDeal } from '@/app/actions';
import { money } from '@/lib/places';
import type { Deal, DealStatus, Listing } from '@/lib/types';
import { ActionForm, Submit } from './form';
import { CurrencySelect } from './place';

export const DEAL_STATUS: Record<DealStatus, string> = {
  proposed: 'Waiting for an answer', agreed: 'Agreed', done: 'Finished', declined: 'Declined', cancelled: 'Cancelled',
};
/** A date as the seller would say it, such as "Sat 9 Jan 2027, 10:00". It has no time zone, so it is read as written. */
export const whenText = (at: string) =>
  `${new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${at.slice(0, 10)}T00:00:00Z`))}, ${at.slice(11, 16)}`;

export function DealForm({ other, listing, sell, currency }: {
  other: { id: string; name: string }; listing: Listing | null; sell: boolean; currency?: string;
}) {
  return (
    <ActionForm action={proposeDeal} className="stack">
      <p>Write down what you agreed, so you both have the same record. {other.name} must accept it. Portal does not take or hold the money.</p>
      <input type="hidden" name="other" value={other.id} />
      {listing ? <><input type="hidden" name="listing" value={listing.id} /><input type="hidden" name="side" value={sell ? 'sell' : 'buy'} /></> : (
        <fieldset className="ticks">
          <legend className="label">In this deal</legend>
          <label className="tick"><input type="radio" name="side" value="sell" defaultChecked={sell} required /> <span>I am selling or doing the work</span></label>
          <label className="tick"><input type="radio" name="side" value="buy" defaultChecked={!sell} /> <span>I am buying or paying</span></label>
        </fieldset>
      )}
      <label className="field"><span className="label">What is it for?</span><input name="title" required minLength={3} maxLength={120} defaultValue={listing?.title} /></label>
      <div className="pair">
        <label className="field"><span className="label">Agreed price</span><input name="amount" inputMode="numeric" required defaultValue={listing?.price ?? ''} /></label>
        <label className="field"><span className="label">Currency</span><CurrencySelect value={listing?.currency ?? currency} /></label>
      </div>
      <label className="field"><span className="label">Date and time</span><span className="hint">Optional. For a visit, lesson, booking or delivery, in the seller’s local time.</span><input name="starts_at" type="datetime-local" /></label>
      <label className="field"><span className="label">What you agreed</span><span className="hint">What is included, any deposit, and what happens if one of you cancels.</span><textarea name="terms" rows={4} maxLength={1000} /></label>
      <Submit>Send to {other.name}</Submit>
    </ActionForm>
  );
}

export function Answer({ deal, answer, children, quiet = false }: { deal: string; answer: string; children: React.ReactNode; quiet?: boolean }) {
  return (
    <ActionForm action={answerDeal}>
      <input type="hidden" name="deal" value={deal} /><input type="hidden" name="answer" value={answer} />
      <Submit className={`button${quiet ? ' button-quiet' : ''}`}>{children}</Submit>
    </ActionForm>
  );
}

export function DealList({ deals, me }: { deals: Deal[]; me: string }) {
  return (
    <ul className="inbox deals">
      {deals.map((d) => (
        <li key={d.id} data-unread={(d.status === 'proposed' && d.proposed_by !== me) || undefined}>
          <div>
            <Link href={`/deals/${d.id}`}>{d.title}</Link>
            <p>{d.seller.id === me ? `Selling to ${d.buyer.name}` : `Buying from ${d.seller.name}`}{d.starts_at && `, ${whenText(d.starts_at)}`}</p>
          </div>
          <span className="deal-end"><strong>{money(d.amount, d.currency)}</strong><span className={`tag deal-${d.status}`}>{DEAL_STATUS[d.status]}</span></span>
        </li>
      ))}
    </ul>
  );
}
