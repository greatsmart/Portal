import type { Metadata } from 'next';
import { ViewTransition } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { deleteListing, setListingStatus } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { Comments } from '@/components/comments';
import { Gallery } from '@/components/gallery';
import { Icon, factIcon } from '@/components/icons';
import { PhoneButtons } from '@/components/phone';
import { WaitingListing } from '@/components/listing-check';
import { Avatar, NotChecked, PersonName } from '@/components/person';
import { PostActions } from '@/components/post-card';
import { Art, ListingGrid } from '@/components/posts';
import { Price } from '@/components/price';
import { SplitRent } from '@/components/split';
import { Visit } from '@/components/visit';
import { FollowButton } from '@/components/reactions';
import { DoorButton } from '@/components/survey';
import { MessageBox, ReportBox, TeamButton } from '@/components/tools';
import { CATEGORIES, canSplit, count, factsText, priceText, plural, replyText, timeAgo } from '@/lib/catalog';
import { findListings, getComments, getListing, getPost, getRating, isTeam, myListingCheck, relationTo } from '@/lib/data';
import { placeText } from '@/lib/places';
import { photoUrl } from '@/lib/supabase/config';
import { myId } from '@/lib/supabase/server';

export async function generateMetadata({ params }: PageProps<'/listing/[id]'>): Promise<Metadata> {
  const listing = await getListing((await params).id);
  if (!listing) return {};
  const description = `${priceText(listing.price, listing.price_unit, listing.currency)}, ${placeText(listing)}. ${listing.description}`.slice(0, 180);
  return {
    title: listing.title, description,
    openGraph: { title: listing.title, description, images: listing.photos[0] ? [photoUrl(listing.photos[0])] : undefined },
  };
}

export default async function ListingPage({ params }: PageProps<'/listing/[id]'>) {
  const listing = await getListing((await params).id);
  if (!listing) notFound();
  const postId = listing.post?.id ?? '';
  const [mine, rating, team, post, comments, relation, similar] = await Promise.all([
    myId(), getRating(listing.seller_id), isTeam(), getPost(postId), getComments(postId), relationTo(listing.seller_id),
    findListings({ categories: [listing.category], country: listing.country }, 5),
  ]);
  const others = similar.items.filter((l) => l.id !== listing.id).slice(0, 4);
  const facts = factsText(listing);
  const own = mine === listing.seller_id;
  const info = CATEGORIES[listing.category];
  const { seller } = listing;
  const hello = `Hello, I saw “${listing.title}” on Portal. Is it still available?`;

  const check = own && listing.status === 'hidden' ? await myListingCheck(listing.id) : null;
  const inCheck = Boolean(check && check.status !== 'approved');

  return (
    <div className="wrap page">
    <Visit seller={listing.seller_id} listing={listing.id} />
    <div className="two">
      <article>
        <ViewTransition name={`photo-${listing.id}`} share="photo" default="none"><div className="hero-photo">
          {listing.photos.length ? <Gallery photos={listing.photos} alt={listing.title} first /> : <Art category={listing.category} />}
        </div></ViewTransition>
        {post && (
          <PostActions post={post} title={listing.title}>
            <a className="act" href="#comments"><Icon name="comment" />{post.comments > 0 ? count(post.comments) : 'Comment'}</a>
          </PostActions>
        )}
        <p className="quiet"><Link href={`/browse?category=${listing.category}`}>{info.name}</Link> in {placeText(listing)}, posted {timeAgo(listing.created_at)}</p>
        <h1>{listing.title}</h1>
        <p className="price price-large"><Price of={listing} /></p>
        {facts.length > 0 && (
          <ul className="facts">{facts.map((fact) => <li key={fact}><Icon name={factIcon(fact)} />{fact}</li>)}</ul>
        )}
        {canSplit(listing) && listing.status === 'active' && <SplitRent price={listing.price!} unit={listing.price_unit} currency={listing.currency} />}
        {listing.status === 'taken' && <p className="notice notice-bad">This one has been taken.</p>}
        {inCheck ? <WaitingListing id={listing.id} category={listing.category} check={check!} />
          : listing.status === 'hidden' && <p className="notice notice-bad">This listing isn’t showing to buyers while our team looks at it.{own && ' Your account is fine.'}</p>}
        {listing.papers_checked && (
          <p className="notice notice-good">We have looked at the ownership papers for this property. It is still wise to have your own lawyer check them.</p>
        )}
        <div className="prose">{listing.description.split(/\n{2,}/).map((part, i) => <p key={i}>{part}</p>)}</div>
        <aside className="advice"><h2>Before you pay</h2><p>{info.advice}</p><Link href="/safety">More safety advice</Link></aside>
        {post && (
          <section className="talk" id="comments">
            <h2>Questions and comments</h2>
            <Comments postId={post.id} owner={listing.seller_id} initial={comments} />
          </section>
        )}
        {!own && listing.status === 'active' && (
          <p className="reach-bar"><span className="price"><Price of={listing} /></span><a className="button" href="#seller"><Icon name="chat" size={19} />Message</a></p>
        )}
      </article>

      <aside className="panel" id="seller">
        <div className="seller">
          <Avatar person={seller} size="l" />
          <h2><Link href={`/u/${seller.handle}`}><PersonName person={seller} /></Link></h2>
          {!seller.is_checked && <NotChecked isNew={!seller.deals_done} />}
          {!own && <FollowButton person={seller} follows={relation.follows} />}
        </div>
        <p className="quiet">{rating ? `${rating.average.toFixed(1)} out of 5 from ${rating.total} review${rating.total === 1 ? '' : 's'}` : 'No reviews yet'}{seller.deals_done > 0 && `, ${plural(seller.deals_done, 'finished deal')}`}</p>
        {replyText(seller.reply_minutes) && <p className="quiet">{replyText(seller.reply_minutes)}</p>}
        {own ? (
          <div className="stack">
            {(listing.status !== 'hidden' || inCheck) && <Link className="button button-wide" href={`/listing/${listing.id}/edit`}>Edit listing</Link>}
            {listing.status !== 'hidden' && (
                <ActionForm action={setListingStatus}>
                  <input type="hidden" name="id" value={listing.id} />
                  <input type="hidden" name="status" value={listing.status === 'active' ? 'taken' : 'active'} />
                  <Submit className="button button-quiet button-wide">{listing.status === 'active' ? 'Mark as taken' : 'Show it again'}</Submit>
                </ActionForm>
            )}
            <details>
              <summary>Delete listing</summary>
              <ActionForm action={deleteListing}>
                <input type="hidden" name="id" value={listing.id} />
                <p>This removes the listing and its photos for good.</p>
                <Submit className="button button-stop">Delete listing</Submit>
              </ActionForm>
            </details>
          </div>
        ) : (
          <>
            {listing.status === 'active' && (
              <div className="stack">
                <MessageBox to={seller.id} name={seller.name} about="listing" id={listing.id} signedIn={Boolean(mine)} here={`/listing/${listing.id}`} starter={hello} />
                {seller.has_phone && <div className="phones"><PhoneButtons person={seller.id} name={seller.name} text={hello} /></div>}
              </div>
            )}
            {listing.status === 'active' && !info.property && <DoorButton door="pay" className="link-button" />}
            <ReportBox kind="listing" target={listing.id} />
          </>
        )}
        {team && (
          <div className="team-tools">
            <h3>Portal team</h3>
            {listing.status === 'hidden' && <p><Link href={`/team/listing/${listing.id}`} prefetch={false}>See if it waits for approval</Link></p>}
            {info.property && (
              <TeamButton action="check_papers" target={listing.id} yes={!listing.papers_checked}>
                {listing.papers_checked ? 'Remove papers checked' : 'Mark papers checked'}
              </TeamButton>
            )}
            <TeamButton action="hide_listing" target={listing.id} yes={listing.status !== 'hidden'}>
              {listing.status === 'hidden' ? 'Show listing again' : 'Hide listing'}
            </TeamButton>
          </div>
        )}
      </aside>
    </div>
    {others.length > 0 && <section className="section"><h2>More like this</h2><ListingGrid items={others} near /></section>}
    </div>
  );
}
