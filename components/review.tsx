import Link from 'next/link';
import { CATEGORIES, plural, timeAgo } from '@/lib/catalog';
import { FLAGS, REASONS, type ReviewQueue } from '@/lib/identity';
import { money } from '@/lib/places';
import { TeamButton } from './tools';

const why = (reasons: string[]) => reasons.map((r) => REASONS[r] ?? r).join('. ');

/** What waits for a person: held deals and payments, identity checks and flags. Nothing here has locked anyone out. */
export function Review({ queue }: { queue: ReviewQueue }) {
  const { deals, listings, posts, identities, flags, payments, passed } = queue;
  return (
    <>
      <section className="section">
        <h2>New listings to check</h2>
        {listings.length ? <ul className="queue">{listings.map((l) => (
          <li key={l.id}><div>
            <p><strong>{l.title}</strong>, {CATEGORIES[l.category].name}</p>
            <p>From <Link href={`/u/${l.handle}`}>{l.name}</Link>. {l.risky ? `${l.known ? 'We know who they are' : l.identity === 'waiting' ? 'Their ID is waiting for you' : 'They haven’t sent an ID yet'}, and ${l.papers ? `${plural(l.papers, 'photo')} of papers` : 'no papers yet'}.` : 'One of their first listings.'}</p>
            <p className="quiet">Sent {timeAgo(l.sent_at)}</p></div>
            <Link className="button button-quiet" href={`/team/listing/${l.id}`} prefetch={false}>Check it</Link></li>
        ))}</ul> : <p className="empty">No listings are waiting.</p>}
      </section>
      <section className="section">
        <h2>New updates, reels and requests to check</h2>
        {posts.length ? <ul className="queue">{posts.map((p) => (
          <li key={p.id}><div>
            <p><strong>{p.kind === 'request' ? 'Request' : p.video ? 'Reel' : 'Update'}</strong>: {p.words || 'No words'}</p>
            <p>From <Link href={`/u/${p.handle}`}>{p.name}</Link>.{p.place && ' It may be offering a home, land or a car.'}</p>
            <p className="quiet">Sent {timeAgo(p.sent_at)}</p></div>
            <Link className="button button-quiet" href={`/team/post/${p.id}`} prefetch={false}>Check it</Link></li>
        ))}</ul> : <p className="empty">Nothing is waiting.</p>}
      </section>
      <section className="section">
        <h2>Deals on hold</h2>
        {deals.length ? <ul className="queue">{deals.map((d) => (
          <li key={d.id}>
            <div>
              <p><strong>{d.title}</strong>, {money(d.amount, d.currency)}{d.listed_price && d.listed_price !== d.amount ? ` (listed at ${money(d.listed_price, d.currency)})` : ''}</p>
              <p>{d.seller.name} sells to {d.buyer.name}. {why(d.reasons)}.</p>
              <p className="quiet">Held {timeAgo(d.held_at)}. {d.waiting === 'accept' ? 'They have accepted it already.' : d.waiting === 'done' ? 'The buyer says it is done.' : 'Nobody has answered it yet.'}</p>
              <details className="report"><summary>Devices and addresses</summary>
                <ul>{d.facts?.map((f, i) => <li key={i}>{f.who}, {f.step}, {timeAgo(f.at)}: account {f.days} days old, address {f.ip ?? 'unknown'}, device {f.device ?? 'unknown'}, {f.agent || 'no browser named'}</li>)}</ul>
              </details>
              <p><Link href={`/u/${d.seller.handle}`}>Seller</Link> · <Link href={`/u/${d.buyer.handle}`}>Buyer</Link></p>
            </div>
            <TeamButton action="decide_deal" target={d.id} yes>Let it go on</TeamButton>
            <TeamButton action="decide_deal" target={d.id} yes={false}>Stop this deal</TeamButton>
          </li>
        ))}</ul> : <p className="empty">No deals are waiting.</p>}
      </section>
      {payments.length > 0 && <section className="section"><h2>Payments on hold</h2><ul className="queue">{payments.map((p) => (
        <li key={p.id}><div><p><Link href={`/u/${p.handle}`}>{p.name}</Link>, expected {money(p.amount, p.currency)}</p><p className="quiet">{timeAgo(p.created_at)}</p></div>
          <TeamButton action="decide_payment" target={p.id} yes>Accept it</TeamButton><TeamButton action="decide_payment" target={p.id} yes={false}>Mark to give back</TeamButton></li>
      ))}</ul></section>}
      <section className="section">
        <h2>Identity checks</h2>
        {identities.length ? <ul className="queue">{identities.map((p) => (
          <li key={p.id}><div><p><Link href={`/u/${p.handle}`}>{p.name}</Link></p><p className="quiet">Sent {timeAgo(p.sent_at)}</p></div><Link className="button button-quiet" href={`/team/identity/${p.id}`} prefetch={false}>Look at the photos</Link></li>
        ))}</ul> : <p className="empty">Nobody is waiting.</p>}
      </section>
      <section className="section">
        <h2>Flags</h2>
        {flags.length ? <ul className="queue">{flags.map((f) => (
          <li key={f.id}><div><p><strong>{FLAGS[f.kind] ?? f.kind}</strong>: <Link href={`/u/${f.handle}`}>{f.name}</Link></p><p>{f.detail}</p><p className="quiet">{timeAgo(f.created_at)}. Nothing has been locked.</p></div><TeamButton action="see_flag" target={f.id} yes>I have looked</TeamButton></li>
        ))}</ul> : <p className="empty">Nothing odd.</p>}
        {passed.length > 0 && <details className="report"><summary>Small signs that held nothing, this week</summary><ul>{passed.map((p, i) => <li key={i}><Link href={`/u/${p.handle}`}>{p.name}</Link>, “{p.title}”, {timeAgo(p.at)}: {why(p.reasons)}</li>)}</ul></details>}
      </section>
    </>
  );
}
