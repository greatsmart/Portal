import type { Metadata } from 'next';
import Link from 'next/link';
import { DealList } from '@/components/deals';
import { Avatar, PersonName } from '@/components/person';
import { plural } from '@/lib/catalog';
import { myDeals } from '@/lib/data';
import { requireMe } from '@/lib/guard';
import { money } from '@/lib/places';
import type { Person } from '@/lib/types';

export const metadata: Metadata = { title: 'Deals and receipts' };

export default async function Deals() {
  const person = await requireMe('/deals');
  const deals = await myDeals();
  const open = deals.filter((d) => d.status === 'proposed' || d.status === 'agreed')
    .sort((a, b) => (a.starts_at ?? '9').localeCompare(b.starts_at ?? '9'));
  const past = deals.filter((d) => !open.includes(d));
  const customers = new Map<string, { person: Person; deals: number; spent: Map<string, number> }>();
  for (const d of deals) {
    if (d.status !== 'done' || d.seller.id !== person.id) continue;
    const c = customers.get(d.buyer.id) ?? { person: d.buyer, deals: 0, spent: new Map() };
    c.deals += 1;
    c.spent.set(d.currency, (c.spent.get(d.currency) ?? 0) + d.amount);
    customers.set(d.buyer.id, c);
  }
  return (
    <div className="narrow page">
      <h1>Deals and receipts</h1>
      <p className="lead">What you agreed with people on Portal. To add one, open your conversation with them and choose “Record a deal”.</p>
      <section className="section">
        <h2>Open now</h2>
        {open.length ? <DealList deals={open} me={person.id} /> : <p className="empty">Nothing open. <Link href="/messages">Go to your messages</Link></p>}
      </section>
      {past.length > 0 && <section className="section"><h2>Finished and closed</h2><DealList deals={past} me={person.id} /></section>}
      {customers.size > 0 && (
        <section className="section">
          <h2>Your customers</h2>
          <ul className="inbox">
            {[...customers.values()].sort((a, b) => b.deals - a.deals).map((c) => (
              <li key={c.person.id}>
                <Avatar person={c.person} />
                <div><Link href={`/u/${c.person.handle}`}><PersonName person={c.person} /></Link><p>{plural(c.deals, 'deal')}, {[...c.spent].map(([currency, total]) => money(total, currency)).join(' and ')}</p></div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
