'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { count, factsText, isWork, postPath, replyText, timeShort, wantTone } from '@/lib/catalog';
import { money, placeText } from '@/lib/places';
import type { ListingBrief, Post, RequestBrief } from '@/lib/types';
import { Clip } from './clip';
import { Comments } from './comments';
import { Gallery } from './gallery';
import { Icon, KindArt, factIcon } from './icons';
import { MessageSheet } from './message';
import { Avatar, NotChecked, PersonName } from './person';
import { Price } from './price';
import { LikeButton, SaveButton, ShareButton, useLike } from './reactions';
import { Rich } from './rich';
import { Sheet } from './sheet';
import { DeletePost, ReportBox } from './tools';
import { TakeOrRun } from './vote';
import { useViewer } from './viewer';

export function PostActions({ post, title, children }: { post: Post; title: string; children?: React.ReactNode }) {
  return (
    <div className="acts">
      <LikeButton post={post} />
      {children}
      <ShareButton path={postPath(post)} title={title} />
      <SaveButton postId={post.id} saved={post.saved} />
    </div>
  );
}

/** Says what “Papers seen” does and doesn't promise. */
export const PapersSeen = () => (
  <Sheet className="papers" title="Papers seen" button={<><Icon name="file" size={16} />Papers seen</>}>
    <div className="stack">
      <p>The Portal team has looked at the ownership papers for this property.</p>
      <p>That doesn’t replace your own check. See the place, meet the owner, and have a lawyer look at the papers before you pay anything.</p>
      <p><Link href="/safety">More safety advice</Link></p>
    </div>
  </Sheet>
);

export function RequestBoard({ request, link = false }: { request: RequestBrief; link?: boolean }) {
  return (
    <div className="ask" data-tone={wantTone(request.category)}>
      <p className="ask-top"><span className="ask-mark">Request</span><strong>{request.budget === null ? 'Budget open' : `Up to ${money(request.budget, request.currency)}`}</strong></p>
      <p className="ask-title">{link ? <Link href={`/requests/${request.id}`}>{request.title}</Link> : request.title}</p>
      <p className="quiet place"><Icon name="pin" size={16} />{placeText(request)}</p>
    </div>
  );
}

function ListingFacts({ listing, minutes, checked }: { listing: ListingBrief; minutes: number | null; checked: boolean }) {
  const facts = factsText(listing);
  const work = isWork(listing.category);
  const answers = work ? replyText(minutes) : null;
  return (
    <div className="post-listing">
      <p className={work && listing.price !== null ? 'price price-work' : 'price'}><Price of={listing} /></p>
      <h3><Link href={`/listing/${listing.id}`}>{listing.title}</Link></h3>
      {(facts.length > 0 || listing.papers_checked || answers || listing.remote || !checked) && (
        <div className="specs">
          {facts.map((fact) => <span key={fact}><Icon name={factIcon(fact)} size={17} />{fact}</span>)}
          {listing.remote && <span><Icon name="globe" size={16} />Online</span>}
          {answers && <span><i className="dot" />{answers}</span>}
          {listing.papers_checked && <PapersSeen />}
          {!checked && <NotChecked />}
        </div>
      )}
    </div>
  );
}

const Words = ({ children }: { children: string }) => {
  const [all, setAll] = useState(false);
  const long = children.length > 220;
  return (
    <p className="post-text">
      {long && !all ? <Rich>{`${children.slice(0, 190).trimEnd()}… `}</Rich> : <Rich>{children}</Rich>}
      {long && !all && <button type="button" onClick={() => setAll(true)}>Read more</button>}
    </p>
  );
};

export function PostCard({ post, first = false, open = false }: { post: Post; first?: boolean; open?: boolean }) {
  const { author, listing, request } = post;
  const viewer = useViewer();
  const router = useRouter();
  const like = useLike(post);
  const [hearts, setHearts] = useState(0);
  const own = viewer?.id === author.id;
  const path = postPath(post);
  const offer = listing ?? post.tagged;
  const title = offer?.title ?? request?.title ?? `${author.name} on Portal`;
  const photos = listing ? listing.photos : post.photos;
  const about = offer ?? request;
  const tip = !about && /(^|\s)#tip\b/i.test(post.body);

  return (
    <article className="post" data-tip={tip || undefined} data-tone={request ? wantTone(request.category) : undefined}>
      <header className="post-head">
        <Link href={`/u/${author.handle}`} tabIndex={-1} aria-hidden="true"><Avatar person={author} /></Link>
        <div>
          <Link className="post-author" href={`/u/${author.handle}`}><PersonName person={author} /></Link>
          <Link className="quiet" href={path}>{about && `${about.area || about.city} · `}<time dateTime={post.created_at} suppressHydrationWarning>{timeShort(post.created_at)}</time></Link>
        </div>
        {tip && <span className="tag tag-tip"><Icon name="bulb" size={15} />Pro tip</span>}
        <Sheet className="round" title="Post options" button={<><Icon name="more" /><span className="sr">Post options</span></>}>
          <div className="stack">
            <ShareButton path={path} title={title} />
            {own && post.kind === 'update' ? <DeletePost id={post.id} /> : own ? <Link className="button button-quiet" href={path}>Manage this post</Link> : (
              listing ? <ReportBox kind="listing" target={listing.id} /> : request ? <ReportBox kind="request" target={request.id} /> : <ReportBox kind="post" target={post.id} />
            )}
          </div>
        </Sheet>
      </header>

      {!listing && post.body && (open ? <p className={`post-text${photos.length || post.video ? '' : ' post-text-big'}`}><Rich>{post.body}</Rich></p> : <div className={photos.length || post.video ? undefined : 'post-text-big'}><Words>{post.body}</Words></div>)}

      {post.video && post.poster ? <Clip id={post.id} video={post.video} poster={post.poster} name={author.name} /> : photos.length > 0 ? (
        <div className="post-photos">
          <Gallery photos={photos} alt={listing?.title ?? `Photo from ${author.name}`} first={first}
            onOpen={() => { if (!open) router.push(path); }}
            onLove={() => { setHearts((n) => n + 1); if (!like.on) void like.set(true); }} />
          {hearts > 0 && <span key={hearts} className="burst" aria-hidden="true"><Icon name="heart" fill size={110} /></span>}
        </div>
      ) : listing ? <Link href={path} tabIndex={-1} aria-hidden="true" className="art"><KindArt kind={listing.category} /></Link> : null}

      {offer && <ListingFacts listing={offer} minutes={author.reply_minutes} checked={author.is_checked} />}
      {request && <><RequestBoard request={request} link />{request.details && <Words>{request.details}</Words>}</>}

      <div className="acts">
        <LikeButton post={post} />
        {open ? <a className="act" href="#comments"><Icon name="comment" /><span className="sr">Comments, </span>{count(post.comments)}</a> : (
          <Sheet className="act" title="Comments" button={<><Icon name="comment" /><span className="sr">Comments, </span>{count(post.comments)}</>}>
            {post.tagged && <TakeOrRun post={post} />}
            <Comments postId={post.id} owner={author.id} />
          </Sheet>
        )}
        <SaveButton postId={post.id} saved={post.saved} />
        {about && post.status === 'live' && (
          <MessageSheet to={author} listing={offer ?? undefined} request={request ?? undefined} phone={Boolean(offer) && author.has_phone} label={request ? 'I can help' : 'Message seller'} className="button act-message" />
        )}
      </div>
    </article>
  );
}
