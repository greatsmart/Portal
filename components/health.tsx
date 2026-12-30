import Link from 'next/link';
import { count } from '@/lib/catalog';
import { countryName, money } from '@/lib/places';
import type { Health as Numbers } from '@/lib/types';

const share = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : 'No data yet');

/** Whether Portal is working, for the team. The first number matters most: a buyer who gets no answer doesn't come back. */
export function Health({ numbers: n }: { numbers: Numbers }) {
  const tiles: [string, string, string][] = [
    [share(n.answered, n.asked), 'of buyers get an answer within a day', `Aim for 70% or more. ${count(n.answered)} of ${count(n.asked)} in the last month.`],
    [share(n.returned, n.joined), 'of new members come back within 30 days', `${count(n.returned)} of ${count(n.joined)} who joined one to two months ago.`],
    [share(n.sellers_asked, n.sellers), 'of sellers got an enquiry this week', `${count(n.sellers_asked)} of ${count(n.sellers)} with something on offer.`],
    [share(n.listings_asked, n.listings), 'of listings were asked about this month', `${count(n.listings_asked)} of ${count(n.listings)}. If this drops, find buyers before more sellers.`],
    [share(n.requests_answered, n.requests), 'of requests were answered', `${count(n.requests_answered)} of ${count(n.requests)} in the last month. If this drops, find more sellers.`],
  ];
  return (
    <section className="section">
      <h2>Is Portal working?</h2>
      <ul className="tiles">{tiles.map(([value, name, more]) => <li key={name}><strong>{value}</strong><span>{name}</span><small>{more}</small></li>)}</ul>
      {n.cities.length > 0 && (
        <div className="table-wrap"><table>
          <caption>Cities, by listings on offer. Put your effort into the next city once buyers here get answers.</caption>
          <thead><tr><th>City</th><th>Listings</th><th>Sellers</th><th>Asked about this month</th></tr></thead>
          <tbody>{n.cities.map((c) => <tr key={`${c.country}${c.city}`}><td>{c.city}, {countryName(c.country)}</td><td>{c.listings}</td><td>{c.sellers}</td><td>{share(c.asked, c.listings)}</td></tr>)}</tbody>
        </table></div>
      )}
      {n.deals.length > 0 && (
        <div className="table-wrap"><table>
          <caption>Deals finished in the last seven days, for working out commission. People can also finish a deal without recording it.</caption>
          <thead><tr><th>Seller</th><th>Deals</th><th>Total</th></tr></thead>
          <tbody>{n.deals.map((d) => <tr key={`${d.handle}${d.currency}`}><td><Link href={`/u/${d.handle}`}>{d.name}</Link></td><td>{d.deals}</td><td>{money(d.total, d.currency)}</td></tr>)}</tbody>
        </table></div>
      )}
    </section>
  );
}
