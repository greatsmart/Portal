import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Answer, DEAL_STATUS, whenText } from '@/components/deals';
import { PrintButton } from '@/components/print';
import { PersonName } from '@/components/person';
import { MessageBox, ReportBox } from '@/components/tools';
import { getDeal, relationTo } from '@/lib/data';
import { requireMe } from '@/lib/guard';
import { money } from '@/lib/places';
import type { Person } from '@/lib/types';

export const metadata: Metadata = { title: 'Deal' };

const day = (iso: string) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso));

/** Someone who has left Portal is named as they were on the day of the deal. */
const who = (person: Person, then?: string) => (person.handle.startsWith('deleted-') ? `${then || person.name} (has left Portal)` : <Link href={`/u/${person.handle}`}><PersonName person={person} /></Link>);

export default async function DealPage({ params }: PageProps<'/deals/[id]'>) {
  const { id } = await params;
  const person = await requireMe(`/deals/${id}`);
  const deal = await getDeal(id);
  if (!deal) notFound();
  const selling = deal.seller.id === person.id;
  const other = selling ? deal.buyer : deal.seller;
  const proposer = deal.proposed_by === person.id;
  const { canReview } = deal.status === 'done' ? await relationTo(other.id) : { canReview: false };
  return (
    <div className="narrow page">
      <p className="no-print"><Link href="/deals">All deals</Link></p>
      <article className="receipt">
        <header><p className="quiet">{deal.status === 'done' ? 'Receipt' : 'Deal'} {deal.id.slice(0, 8).toUpperCase()}</p><span className={`tag deal-${deal.status}`}>{DEAL_STATUS[deal.status]}</span></header>
        <h1>{deal.title}</h1>
        <p className="price price-large">{money(deal.amount, deal.currency)}</p>
        <dl>
          <div><dt>Seller</dt><dd>{who(deal.seller, deal.seller_name)}</dd></div>
          <div><dt>Buyer</dt><dd>{who(deal.buyer, deal.buyer_name)}</dd></div>
          {deal.listing && <div><dt>Listing</dt><dd><Link href={`/listing/${deal.listing.id}`}>{deal.listing.title}</Link></dd></div>}
          {deal.listed_price && deal.listed_price !== deal.amount && <div><dt>Price on the listing</dt><dd>{money(deal.listed_price, deal.currency)}</dd></div>}
          {deal.starts_at && <div><dt>When</dt><dd>{whenText(deal.starts_at)}, seller’s time</dd></div>}
          <div><dt>Written</dt><dd>{day(deal.created_at)}</dd></div>
          {deal.agreed_at && <div><dt>Accepted</dt><dd>{day(deal.agreed_at)}</dd></div>}
          {deal.done_at && <div><dt>Finished</dt><dd>{day(deal.done_at)}, confirmed by the buyer</dd></div>}
        </dl>
        {deal.terms && <div className="prose"><h2>What you agreed</h2>{deal.terms.split(/\n+/).map((line, i) => <p key={i}>{line}</p>)}</div>}
        <p className="hint">A record of what two people agreed on Portal. Portal did not take, hold or check any payment.</p>
      </article>
      {deal.on_hold && (
        <div className="notice no-print">
          <p><strong>Our team is checking this deal.</strong></p>
          <p>Something about it looked unusual, so a person looks before it goes on. Nothing has been refused and your account works as normal. If you have already answered, you don’t need to do it again. Don’t send money until this message is gone.</p>
        </div>
      )}
      <div className="stack no-print">
        {deal.status === 'proposed' && (proposer ? (
          <><p>Waiting for {other.name} to accept.</p><Answer deal={deal.id} answer="cancel" quiet>Take it back</Answer></>
        ) : (
          <div className="deal-do"><Answer deal={deal.id} answer="accept">Accept the deal</Answer><Answer deal={deal.id} answer="decline" quiet>Decline</Answer></div>
        ))}
        {deal.status === 'agreed' && (selling ? (
          <><p>When it is done, {other.name} confirms it here. Then you both get a receipt and can review each other.</p><Answer deal={deal.id} answer="cancel" quiet>Cancel the deal</Answer></>
        ) : (
          <><p>Confirm only when you have what you paid for. This can’t be undone.</p>
            <div className="deal-do"><Answer deal={deal.id} answer="done">I got what we agreed</Answer><Answer deal={deal.id} answer="cancel" quiet>Cancel the deal</Answer></div></>
        ))}
        {canReview && <Link className="button" href={`/u/${other.handle}?tab=reviews`}>Review {other.name}</Link>}
        {deal.status === 'done' && !selling && deal.listing && <Link className="button button-quiet" href={`/listing/${deal.listing.id}`}>Deal with {other.name} again</Link>}
        <PrintButton>Print or save as PDF</PrintButton>
        <details><summary>Message {other.name}</summary><MessageBox to={other.id} name={other.name} signedIn here={`/deals/${deal.id}`} starter={`Hello, about our deal “${deal.title}”: `} /></details>
        <details className="report"><summary>Something went wrong</summary>
          <p>Write to {other.name} first and keep the messages here, so there is a record. If money was taken for nothing, tell your bank and the police straight away. Portal can close an account, but it can’t return money, because it never holds any.</p>
          <ReportBox kind="profile" target={other.id} />
        </details>
      </div>
    </div>
  );
}
