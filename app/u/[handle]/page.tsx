import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { addReview, setBlock } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { Feed } from '@/components/feed';
import { Icon } from '@/components/icons';
import { PhoneButtons } from '@/components/phone';
import { Avatar, Checked, PersonName, tone } from '@/components/person';
import { ListingGrid } from '@/components/posts';
import { FollowButton, Followers, ShareButton } from '@/components/reactions';
import { Sheet } from '@/components/sheet';
import { CloseAccount, MessageBox, ReportBox, TeamButton } from '@/components/tools';
import { Visit } from '@/components/visit';
import { CATEGORIES, replyText, timeAgo } from '@/lib/catalog';
import { getFeed, getMenu, getProfile, getRating, getReviews, isTeam, listingsBy, relationTo } from '@/lib/data';
import { placeOf } from '@/lib/places';
import { myId } from '@/lib/supabase/server';

export async function generateMetadata({ params }: PageProps<'/u/[handle]'>): Promise<Metadata> {
  const person = await getProfile((await params).handle);
  return person ? { title: `${person.name} on Portal`, description: person.about.slice(0, 180) || undefined } : {};
}

const TABS = { posts: 'Posts', listings: 'Listings', reviews: 'Reviews' } as const;

export default async function ProfilePage({ params, searchParams }: PageProps<'/u/[handle]'>) {
  const person = await getProfile((await params).handle);
  if (!person) notFound();
  const raw = (await searchParams).tab;
  const tab = raw === 'listings' || raw === 'reviews' ? raw : 'posts';
  const [mine, feed, listings, reviews, rating, relation, team, menu] = await Promise.all([
    myId(), getFeed({ author: person.id }), listingsBy(person.id), getReviews(person.id), getRating(person.id), relationTo(person.id), isTeam(), getMenu(person.id),
  ]);
  const own = mine === person.id;
  return (
    <div className="profile">
      <Visit seller={person.id} />
      <div className={`cover tone-${tone(person.id)}`} />
      <div className="wrap profile-wrap">
        <header className="profile-head">
          <Avatar person={person} size="xl" />
          <div className="profile-name">
            <h1>{person.name}</h1>
            <p className="quiet">@{person.handle} {person.is_checked && <Checked />}</p>
          </div>
          <div className="profile-do">
            {own ? <Link className="button button-quiet" href="/account/profile">Edit profile</Link> : person.closed ? <p>This account is closed.</p> : relation.blocks ? <p>You have blocked {person.name}.</p> : (
              <>
                <FollowButton person={person} follows={relation.follows} className="button" />
                <Sheet className="button button-quiet" title={`Message ${person.name}`} button={<><Icon name="chat" size={19} />Message</>}>
                  <MessageBox to={person.id} name={person.name} signedIn={Boolean(mine)} here={`/u/${person.handle}`} />
                </Sheet>
                {person.has_phone && <PhoneButtons person={person.id} name={person.name} text="Hello, I found you on Portal." />}
              </>
            )}
            {menu?.menu.is_open && menu.items.length > 0 && <Link className="button button-quiet" href={`/m/${person.handle}`}>See the menu</Link>}
            <ShareButton path={`/u/${person.handle}`} title={`${person.name} on Portal`} />
            {!own && (
              <Sheet className="round" title="More options" button={<><Icon name="more" /><span className="sr">More options</span></>}>
                <div className="stack">
              {mine && (
                <ActionForm action={setBlock}>
                  <input type="hidden" name="person" value={person.id} />
                  <input type="hidden" name="on" value={relation.blocks ? '0' : '1'} />
                  <Submit className="link-button">{relation.blocks ? 'Unblock' : 'Block this person'}</Submit>
                </ActionForm>
              )}
              <ReportBox kind="profile" target={person.id} />
                </div>
              </Sheet>
            )}
          </div>
        </header>
        <div className="profile-about">
          {person.about && <div className="prose">{person.about.split(/\n{2,}/).map((part, i) => <p key={i}>{part}</p>)}</div>}
          <p className="profile-facts">
            <span><Followers person={person} follows={relation.follows} total={person.followers} /></span>
            {rating && <span><strong>{rating.average.toFixed(1)}</strong> out of 5 from {rating.total} review{rating.total === 1 ? '' : 's'}</span>}
            {(person.city || person.country) && <span><Icon name="pin" size={17} />{[person.area, placeOf(person)].filter(Boolean).join(', ')}</span>}
            {person.deals_done > 0 && <span><strong>{person.deals_done}</strong> finished {person.deals_done === 1 ? 'deal' : 'deals'}</span>}
            {replyText(person.reply_minutes) && <span>{replyText(person.reply_minutes)}</span>}
          </p>
          {person.trades.length > 0 && <p className="tags">{person.trades.map((t) => <Link key={t} className="tag" href={`/browse?category=${t}`}>{CATEGORIES[t].name}</Link>)}</p>}
          {team && (
            <div className="team-tools">
              <h3>Portal team</h3>
              <TeamButton action="check_seller" target={person.id} yes={!person.is_checked}>{person.is_checked ? 'Remove Checked badge' : 'Give Checked badge'}</TeamButton>
              {!own && <CloseAccount person={person} />}
            </div>
          )}
        </div>
        <nav className="tabs" aria-label={`From ${person.name}`}>
          {(Object.keys(TABS) as (keyof typeof TABS)[]).map((key) => (
            <Link key={key} href={`/u/${person.handle}${key === 'posts' ? '' : `?tab=${key}`}`} scroll={false} aria-current={tab === key ? 'page' : undefined}>
              {TABS[key]}{key === 'listings' && listings.length > 0 && ` (${listings.length})`}{key === 'reviews' && rating && ` (${rating.total})`}
            </Link>
          ))}
        </nav>
        {tab === 'posts' && (feed.items.length
          ? <div className="column"><h2 className="sr">Posts</h2><Feed key={person.id} start={feed} filter={{ author: person.id }} /></div>
          : <p className="empty">{own ? <>Nothing posted yet. <Link href="/post/new">Share your first post.</Link></> : 'Nothing posted yet.'}</p>)}
        {tab === 'listings' && (listings.length ? <ListingGrid items={listings} /> : <p className="empty">Nothing on offer right now.</p>)}
        {tab === 'reviews' && (
          <div className="column">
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
                    <header>
                      <Avatar person={r.author} />
                      <div><PersonName person={r.author} /><p className="quiet">{timeAgo(r.created_at)}</p></div>
                      <strong>{r.rating} out of 5</strong><span className="checked"><Icon name="check" size={13} />Finished deal</span>
                    </header>
                    <p>{r.body}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="empty">No reviews yet. People can review {own ? 'you' : person.name} once they have finished a deal on Portal together.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
