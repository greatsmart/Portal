import type { Metadata } from 'next';
import Link from 'next/link';
import { EmailSwitch } from '@/components/emails';
import { priceText, replyText } from '@/lib/catalog';
import { myEmailChoices, myReport } from '@/lib/data';
import { requireMe } from '@/lib/guard';
import { mailOn } from '@/lib/mail';
import { money } from '@/lib/places';
import { tips } from '@/lib/report';
import { isLive } from '@/lib/supabase/config';

export const metadata: Metadata = { title: 'Your week' };

const change = (now: number, before: number) => (now === before ? 'Same as the week before' : `${Math.abs(now - before)} ${now > before ? 'more' : 'fewer'} than the week before`);

export default async function Report() {
  await requireMe('/account/report');
  const [report, emails] = await Promise.all([myReport(), myEmailChoices()]);
  const { now, before } = report;
  const tiles: [string, number, number][] = [
    ['people viewed your pages', now.visitors, before.visitors], ['people wrote to you', now.writers, before.writers],
    ['opened your number', now.numbers, before.numbers], ['deals finished', now.deals, before.deals],
  ];
  const advice = tips(report);
  return (
    <div className="narrow page">
      <h1>Your week</h1>
      <p className="lead">The last seven days. Only you can see this. Viewers are counted only when they allow it, so the real number is higher.</p>
      <ul className="tiles">{tiles.map(([name, n, was]) => <li key={name}><strong>{n}</strong><span>{name}</span><small>{change(n, was)}</small></li>)}</ul>
      {advice.length > 0 && <section className="section"><h2>What would help</h2><ul className="tips">{advice.map((tip) => <li key={tip}>{tip}</li>)}</ul></section>}
      <section className="section">
        <h2>Your listings</h2>
        {report.listings.length ? (
          <ul className="queue">
            {report.listings.map((l) => (
              <li key={l.id}>
                <div>
                  <p><Link href={`/listing/${l.id}`}>{l.title}</Link></p>
                  <p className="quiet">{l.visitors} viewed, {l.writers} wrote. {priceText(l.price, l.price_unit, l.currency)}{l.usual_price && `. Similar ones are around ${money(l.usual_price, l.currency)}`}</p>
                </div>
                <Link className="button button-quiet button-small" href={`/listing/${l.id}/edit`}>Edit<span className="sr"> {l.title}</span></Link>
              </li>
            ))}
          </ul>
        ) : <p className="empty">Nothing on offer right now. <Link href="/sell">Post a listing</Link></p>}
      </section>
      <section className="section">
        <h2>How you compare</h2>
        <p>{replyText(report.reply_minutes) ?? (report.reply_minutes === null ? 'After three people have written to you, we show how fast you answer.' : 'You usually take more than two days to answer.')}{report.usual_reply && `. Similar sellers: ${(replyText(report.usual_reply) ?? 'More than two days').replace('Usually answers', 'answer')}`}.</p>
        <p className="quiet">“Best sellers first” puts finished deals, good reviews and fast answers at the top of the search.</p>
      </section>
      {(mailOn() || !isLive) && <EmailSwitch kind="weekly" on={emails.weekly}>{emails.weekly ? 'You get this by email once a week.' : 'Get this by email once a week.'}</EmailSwitch>}
    </div>
  );
}
