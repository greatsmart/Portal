import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { addReview, setBlock, setFollow } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { Checked, ListingGrid, PersonName } from '@/components/posts';
import { MessageBox, ReportBox, TeamButton } from '@/components/tools';
import { CATEGORIES, timeAgo, whatsappUrl } from '@/lib/catalog';
import { getProfile, getRating, getReviews, isTeam, listingsBy, relationTo } from '@/lib/data';
import { myId } from '@/lib/supabase/server';

export async function generateMetadata({ params }: PageProps<'/u/[handle]'>): Promise<Metadata> {
  const person = await getProfile((await params).handle);
  return person ? { title: `${person.name} on Portal`, description: person.about.slice(0, 180) || undefined } : {};
}

export default async function ProfilePage({ params }: PageProps<'/u/[handle]'>) {
  const person = await getProfile((await params).handle);
  if (!person) notFound();
  const [mine, listings, reviews, rating, relation, team] = await Promise.all([
    myId(), listingsBy(person.id), getReviews(person.id), getRating(person.id), relationTo(person.id), isTeam(),
  ]);
  const own = mine === person.id;
  return (
    <div className="page">
      <header className="shopfront">
        <div className="wrap">
          <h1>{person.name}</h1>
          <p>{[person.trades.map((t) => CATEGORIES[t].name).join(', '), person.area].filter(Boolean).join(' in ') || 'Portal member'}</p>
          <div className="shopfront-facts">
            {person.is_checked && <Checked />}
            {rating && <span>{rating.average.toFixed(1)} out of 5 from {rating.total} review{rating.total === 1 ? '' : 's'}</span>}
          </div>
        </div>
      </header>
      <div className="wrap two">
        <div>
          {person.about && <div className="prose">{person.about.split(/\n{2,}/).map((part, i) => <p key={i}>{part}</p>)}</div>}
          <section>
            <h2>Listings</h2>
            {listings.length ? <ListingGrid items={listings} /> : <p className="empty">{own ? <>Nothing posted yet. <Link href="/sell">Post your first listing.</Link></> : 'Nothing posted right now.'}</p>}
          </section>
          <section className="section">
            <h2>Reviews</h2>
            {relation.canReview && (
              <ActionForm action={addReview} className="stack review-form">
                <input type="hidden" name="person" value={person.id} />
                <fieldset className="stars">
                  <legend>How did it go with {person.name}?</legend>
                  {[1, 2, 3, 4, 5].map((n) => <label key={n}><input type="radio" name="rating" value={n} required /><span>{n}</span></label>)}
                  <span className="hint">1 is bad, 5 is excellent</span>
                </fieldset>
                <label className="field"><span className="label">Your review</span><textarea name="body" rows={3} minLength={10} maxLength={1000} required /></label>
                <Submit>Post review</Submit>
              </ActionForm>
            )}
            {reviews.length ? (
              <ul className="reviews">
                {reviews.map((r) => (
                  <li key={r.id}>
                    <p><strong>{r.rating} out of 5</strong></p>
                    <p>{r.body}</p>
                    <p className="quiet"><PersonName person={r.author} />, {timeAgo(r.created_at)}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="empty">No reviews yet. People can review {own ? 'you' : person.name} after both sides have exchanged messages on Portal.</p>}
          </section>
        </div>
        <aside className="panel">
          {own ? <Link className="button button-wide" href="/account/profile">Edit profile</Link> : (
            <div className="stack">
              {relation.blocks ? <p>You have blocked {person.name}.</p> : (
                <>
                  <MessageBox to={person.id} name={person.name} signedIn={Boolean(mine)} here={`/u/${person.handle}`} />
                  {person.phone && (
                    <div className="pair">
                      <a className="button button-quiet" href={whatsappUrl(person.phone, 'Hello, I found you on Portal.')} target="_blank" rel="noreferrer">WhatsApp</a>
                      <a className="button button-quiet" href={`tel:${person.phone}`}>Call</a>
                    </div>
                  )}
                  <ActionForm action={setFollow}>
                    <input type="hidden" name="person" value={person.id} />
                    <input type="hidden" name="on" value={relation.follows ? '0' : '1'} />
                    <Submit className="button button-quiet button-wide">{relation.follows ? 'Stop following' : 'Follow'}</Submit>
                  </ActionForm>
                </>
              )}
              {mine && (
                <ActionForm action={setBlock}>
                  <input type="hidden" name="person" value={person.id} />
                  <input type="hidden" name="on" value={relation.blocks ? '0' : '1'} />
                  <Submit className="link-button">{relation.blocks ? 'Unblock' : 'Block this person'}</Submit>
                </ActionForm>
              )}
              <ReportBox kind="profile" target={person.id} />
            </div>
          )}
          {team && (
            <div className="team-tools">
              <h3>Portal team</h3>
              <TeamButton action="check_seller" target={person.id} yes={!person.is_checked}>{person.is_checked ? 'Remove Checked badge' : 'Give Checked badge'}</TeamButton>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
