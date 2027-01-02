import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DecideListing } from '@/components/listing-check';
import { CATEGORIES, isId, plural, timeAgo } from '@/lib/catalog';
import { getListing, openListingCheck, teamAccess } from '@/lib/data';
import { PAPERS } from '@/lib/identity';

export const metadata: Metadata = { title: 'Check a listing', robots: { index: false } };

export default async function CheckListing({ params }: PageProps<'/team/listing/[id]'>) {
  const { id } = await params;
  if ((await teamAccess()) !== 'yes' || !isId(id)) notFound();
  const [listing, check] = await Promise.all([getListing(id), openListingCheck(id)]);
  if (!listing || !check) notFound();
  const { seller } = listing;
  return (
    <div className="narrow page stack">
      <p><Link href="/team">Back to the team page</Link></p>
      <h1>{listing.title}</h1>
      <p>{CATEGORIES[listing.category].name}, sent {timeAgo(check.sent_at)} by <Link href={`/u/${seller.handle}`}>{seller.name}</Link>. <Link href={`/listing/${id}`}>See the listing</Link></p>
      <ul>
        <li>Joined {timeAgo(check.joined)}. {plural(check.approved, 'listing')} approved before, {check.refused} refused.</li>
        <li>{check.known ? 'We know who this person is.' : check.identity === 'waiting' ? <Link href={`/team/identity/${seller.id}`} prefetch={false}>Their ID is waiting for you</Link> : 'They haven’t sent a good ID yet.'}</li>
        {check.copies > 0 && <li><strong>The same title and words are on {plural(check.copies, 'listing')} from other people.</strong></li>}
        {check.shown_before && <li>It was approved before, and the seller has changed it.</li>}
      </ul>
      {check.reply && <blockquote>{check.reply}</blockquote>}
      {check.risky && <>
        <h2>Papers</h2>
        <p>{PAPERS[listing.category]}</p>
        {check.photos.length ? <div className="id-photos">{check.photos.map((url, i) => <figure key={url}><img src={url} alt={`Paper ${i + 1}`} /><figcaption>{i + 1}</figcaption></figure>)}</div> : <p className="empty">No papers yet. Ask for them below.</p>}
        <ul><li>Is the name on the papers the same as on the ID, or is there a letter from the owner?</li><li>Do the address, plate or plot match the listing?</li><li>If you are not sure, call the owner or visit.</li></ul>
      </>}
      {check.status === 'waiting' ? <DecideListing id={id} ready={!check.risky || check.known} />
        : <p>{{ more: 'You asked for more', refused: 'You said no', approved: 'Approved' }[check.status]}{check.note && `: ${check.note}`}</p>}
      <p className="quiet">We have written down that you opened this. Photos of papers stop loading after two minutes.</p>
    </div>
  );
}
