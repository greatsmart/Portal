import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { PersonName } from '@/components/person';
import { CloseAccount, TeamButton } from '@/components/tools';
import { REPORT_REASONS, timeAgo } from '@/lib/catalog';
import { Review } from '@/components/review';
import { Health } from '@/components/health';
import { marketHealth, openCheckRequests, openReports, reviewQueue, teamAccess } from '@/lib/data';

export const metadata: Metadata = { title: 'Portal team', robots: { index: false } };

export default async function Team() {
  const access = await teamAccess();
  if (access === 'no') notFound();
  if (access === 'needs_code') redirect('/account/security');
  const [reports, checks, health, queue] = await Promise.all([openReports(), openCheckRequests(), marketHealth(), reviewQueue()]);
  return (
    <div className="wrap page">
      <h1>Portal team</h1>
      <Review queue={queue} />
      <section className="section">
        <h2>Open reports</h2>
        {reports.length ? (
          <ul className="queue">
            {reports.map((r) => (
              <li key={r.id}>
                <div>
                  <p>
                    <strong>{REPORT_REASONS[r.reason as keyof typeof REPORT_REASONS]}</strong>{' '}
                    {r.listing && <Link href={`/listing/${r.listing.id}`}>{r.listing.title}</Link>}
                    {r.request && <Link href={`/requests/${r.request.id}`}>{r.request.title}</Link>}
                    {r.post && <Link href={`/p/${r.post.id}`}>{r.post.body.slice(0, 80) || 'Photo post'}</Link>}
                    {r.comment && <>Comment by <Link href={`/u/${r.comment.author.handle}`}>{r.comment.author.name}</Link>: “{r.comment.body}”</>}
                    {r.profile && <Link href={`/u/${r.profile.handle}`}>{r.profile.name}</Link>}
                  </p>
                  {r.details && <p>{r.details}</p>}
                  <p className="quiet">From <Link href={`/u/${r.reporter.handle}`}>{r.reporter.name}</Link>, {timeAgo(r.created_at)}</p>
                </div>
                {r.profile && <CloseAccount person={r.profile} />}
                {r.comment && <TeamButton action="remove_comment" target={r.comment.id} yes>Remove comment</TeamButton>}
                <TeamButton action="resolve_report" target={r.id} yes>Mark as dealt with</TeamButton>
              </li>
            ))}
          </ul>
        ) : <p className="empty">No open reports.</p>}
      </section>
      <section className="section">
        <h2>People who want a call or a visit</h2>
        {checks.length ? (
          <ul className="queue">
            {checks.map((c) => (
              <li key={c.person.id}>
                <div>
                  <p><Link href={`/u/${c.person.handle}`}><PersonName person={c.person} /></Link>{c.person.phone && ` (${c.person.phone})`}</p>
                  <p>{c.note}</p>
                  <p className="quiet">Asked {timeAgo(c.created_at)}</p>
                </div>
                <TeamButton action="check_seller" target={c.person.id} yes>Give Checked badge</TeamButton>
                <TeamButton action="check_seller" target={c.person.id} yes={false}>Decline</TeamButton>
              </li>
            ))}
          </ul>
        ) : <p className="empty">Nobody is waiting.</p>}
      </section>
      <Health numbers={health} />
    </div>
  );
}
