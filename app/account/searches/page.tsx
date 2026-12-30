import type { Metadata } from 'next';
import Link from 'next/link';
import { deleteSearch } from '@/app/actions';
import { EmailSwitch } from '@/components/emails';
import { ActionForm, Submit } from '@/components/form';
import { CATEGORIES } from '@/lib/catalog';
import { myEmailChoices, mySearches } from '@/lib/data';
import { requireMe } from '@/lib/guard';
import { mailOn } from '@/lib/mail';
import { countryName, money } from '@/lib/places';
import { isLive } from '@/lib/supabase/config';
import type { SavedSearch } from '@/lib/types';

export const metadata: Metadata = { title: 'Saved searches' };

function inWords(s: SavedSearch) {
  const where = [s.area, s.city, s.country && countryName(s.country)].filter(Boolean).join(', ');
  return [
    s.categories.length ? s.categories.map((c) => CATEGORIES[c].name).join(' or ') : 'Everything', s.words && `“${s.words}”`, where && `in ${where}`,
    s.min_price && `from ${money(s.min_price, s.currency!)}`, s.max_price && `up to ${money(s.max_price, s.currency!)}`,
  ].filter(Boolean).join(' ');
}
function link(s: SavedSearch) {
  const all = {
    q: s.words, category: s.categories.length === 1 ? s.categories[0] : '', country: s.country ?? 'any', city: s.city, area: s.area,
    currency: s.min_price || s.max_price ? s.currency : '', min: s.min_price, max: s.max_price,
  };
  return `/browse?${new URLSearchParams(Object.entries(all).flatMap(([key, value]) => (value ? [[key, String(value)]] : [])))}`;
}

export default async function Searches() {
  await requireMe('/account/searches');
  const [searches, emails] = await Promise.all([mySearches(), myEmailChoices()]);
  return (
    <div className="narrow page">
      <h1>Saved searches</h1>
      <p className="lead">When somebody posts a match, or lowers a price into your range, it shows under Activity.</p>
      {searches.length ? (
        <ul className="queue">
          {searches.map((s) => (
            <li key={s.id}>
              <div><Link href={link(s)}>{inWords(s)}</Link></div>
              <ActionForm action={deleteSearch}><input type="hidden" name="id" value={s.id} /><Submit className="link-button">Delete<span className="sr"> {inWords(s)}</span></Submit></ActionForm>
            </li>
          ))}
        </ul>
      ) : <div className="empty"><p>Search for something, then choose “Save this search”.</p><Link className="button" href="/browse">Explore</Link></div>}
      {(mailOn() || !isLive) && (
        <section className="section">
          <h2>By email</h2>
          <EmailSwitch kind="matches" on={emails.matches}>{emails.matches ? 'You get one email a day when there are new matches.' : 'Get one email a day, only when there are new matches.'}</EmailSwitch>
        </section>
      )}
    </div>
  );
}
