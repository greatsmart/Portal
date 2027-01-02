import { createHash, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { priceText, type PriceUnit } from '@/lib/catalog';
import { sweepFiles } from '@/lib/files';
import { mailOn, send, type Mail } from '@/lib/mail';
import { tips } from '@/lib/report';
import { siteUrl } from '@/lib/site';
import { stopQuery, type EmailKind } from '@/lib/stop';
import { SUPABASE_URL, isLive } from '@/lib/supabase/config';
import type { SellerReport } from '@/lib/types';

export const maxDuration = 60;
const digest = (text: string) => createHash('sha256').update(text).digest();

type Match = { id: string; title: string; price: number | null; price_unit: PriceUnit; currency: string; city: string };

/** Vercel calls this once a day (vercel.json). It tidies the counts and sends the emails people asked for. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !timingSafeEqual(digest(request.headers.get('authorization') ?? ''), digest(`Bearer ${secret}`))) return new Response('Not found', { status: 404 });
  if (!isLive || !process.env.SUPABASE_SECRET_KEY) return Response.json({ skipped: 'no database' });
  const db = createClient(SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
  const upkeep = await db.rpc('daily_upkeep');
  if (upkeep.error) console.error('daily_upkeep', upkeep.error.message);
  const files = await sweepFiles();
  if (!mailOn()) return Response.json({ upkeep: !upkeep.error, files, emails: 'off' });

  const site = siteUrl();
  const [matches, weekly] = [await db.rpc('take_match_emails'), await db.rpc('take_weekly_emails')];
  for (const { error } of [matches, weekly]) if (error) console.error('emails', error.message);
  const stops = (person: string, kind: EmailKind) => ({ stop: `${site}/stop-emails?${stopQuery(person, kind)}`, stopNow: `${site}/api/stop-emails?${stopQuery(person, kind)}` });
  const mails: Mail[] = [
    ...((matches.data ?? []) as { person: string; email: string; name: string; items: Match[] }[]).map(({ person, email, name, items }) => ({
      to: email, subject: items.length === 1 ? `New on Portal: ${items[0].title}` : `${items.length} new matches on Portal`,
      lines: [{ text: `Hello ${name}, these match a search you saved:` },
        ...items.map((l) => ({ text: `${l.title}, ${priceText(l.price, l.price_unit, l.currency)}, ${l.city}`, link: `${site}/listing/${l.id}` }))],
      ...stops(person, 'matches'),
    })),
    ...((weekly.data ?? []) as { person: string; email: string; name: string; report: SellerReport }[]).map(({ person, email, name, report }) => ({
      to: email, subject: `${report.now.visitors} people viewed your page this week`,
      lines: [{ text: `Hello ${name}. This week ${report.now.visitors} people viewed your pages, ${report.now.writers} wrote to you and ${report.now.numbers} opened your number.` },
        ...tips(report).map((text) => ({ text })), { text: 'See the whole report', link: `${site}/account/report` }],
      ...stops(person, 'weekly'),
    })),
  ];
  let sent = 0;
  // One at a time, because the email service allows only a few each second.
  const end = Date.now() + 45_000;
  for (const mail of mails) {
    if (Date.now() > end) { console.error('emails left unsent', mails.length - sent); break; }
    if (await send(mail)) sent += 1;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return Response.json({ upkeep: !upkeep.error, files, due: mails.length, sent });
}
