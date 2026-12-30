'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CATEGORIES, count, factsText, postPath, priceText, timeAgo } from '@/lib/catalog';
import { money, placeText } from '@/lib/places';
import type { ListingBrief, Post, RequestBrief } from '@/lib/types';
import { Clip } from './clip';
import { Comments } from './comments';
import { Gallery } from './gallery';
import { Icon, KindIcon } from './icons';
import { PhoneButtons } from './phone';
import { Avatar, PersonName } from './person';
import { LikeButton, SaveButton, ShareButton, useLike } from './reactions';
import { Rich } from './rich';
import { Sheet } from './sheet';
import { DeletePost, MessageBox, ReportBox } from './tools';
import { TakeOrRun } from './vote';
import { useViewer } from './viewer';

export const askAbout = (listing: { title: string }) => `Hello, I saw “${listing.title}” on Portal. Is it still available?`;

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

export function RequestBoard({ request, link = false }: { request: RequestBrief; link?: boolean }) {
  return (
    <div className={`ask art-${request.category}`}>
      <p className="ask-kind"><KindIcon category={request.category} size={24} /> Looking for</p>
      <p className="ask-title">{link ? <Link href={`/requests/${request.id}`}>{request.title}</Link> : request.title}</p>
      <p className="ask-facts"><span>{request.budget === null ? 'Budget open' : `Up to ${money(request.budget, request.currency)}`}</span><span><Icon name="pin" size={16} />{placeText(request)}</span></p>
    </div>
  );
}

function ListingFacts({ listing }: { listing: ListingBrief }) {
  const facts = factsText(listing);
  return (
    <div className="post-listing">
      <div>
        <p className="price">{priceText(listing.price, listing.price_unit, listing.currency)}</p>
        <h3><Link href={`/listing/${listing.id}`}>{listing.title}</Link></h3>
        <p className="quiet place"><Icon name="pin" size={16} />{[placeText(listing), ...facts].join(', ')}</p>
      </div>
      {listing.papers_checked && <span className="checked">Papers seen</span>}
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
  const title = listing?.title ?? request?.title ?? `${author.name} on Portal`;
  const photos = listing ? listing.photos : post.photos;
  const did = listing ? CATEGORIES[listing.category].tag : request ? 'Request' : null;

  return (
    <article className="post">
      <header className="post-head">
        <Link href={`/u/${author.handle}`} tabIndex={-1} aria-hidden="true"><Avatar person={author} /></Link>
        <div>
          <Link className="post-author" href={`/u/${author.handle}`}><PersonName person={author} /></Link>
          <Link className="quiet" href={path}><time dateTime={post.created_at} suppressHydrationWarning>{timeAgo(post.created_at)}</time></Link>
        </div>
        {did && <span className={`tag${request ? ' tag-ask' : ''}`}>{did}</span>}
        <Sheet className="round" title="Post options" button={<><Icon name="more" /><span className="sr">Post options</span></>}>
          {own && post.kind === 'update' ? <DeletePost id={post.id} /> : own ? <Link className="button button-quiet" href={path}>Manage this post</Link> : (
            listing ? <ReportBox kind="listing" target={listing.id} open /> : request ? <ReportBox kind="request" target={request.id} open /> : <ReportBox kind="post" target={post.id} open />
          )}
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
      ) : listing ? <Link href={path} tabIndex={-1} aria-hidden="true" className={`art art-${listing.category}`}><KindIcon category={listing.category} size={120} /></Link> : null}

      {listing && <ListingFacts listing={listing} />}
      {post.tagged && <><ListingFacts listing={post.tagged} /><TakeOrRun post={post} /></>}
      {request && <><RequestBoard request={request} link />{request.details && <Words>{request.details}</Words>}</>}

      {!own && (listing || request) && post.status === 'live' && (
        <div className="post-reach">
          <Sheet className="button" title={`Message ${author.name}`} button={<><Icon name="chat" size={19} />{listing ? 'Message seller' : 'I can help'}</>}>
            <MessageBox to={author.id} name={author.name} about={listing ? 'listing' : 'request'} id={(listing ?? request)!.id}
              signedIn={Boolean(viewer)} here={path} starter={listing ? askAbout(listing) : undefined} />
          </Sheet>
          {listing && author.has_phone && <PhoneButtons person={author.id} name={author.name} text={askAbout(listing)} />}
        </div>
      )}

      <PostActions post={post} title={title}>
        {open ? <a className="act" href="#comments"><Icon name="comment" />{post.comments > 0 ? count(post.comments) : 'Comment'}</a> : (
          <Sheet className="act" title="Comments" button={<><Icon name="comment" /><span className="sr">Comments, </span>{post.comments > 0 ? count(post.comments) : 'Comment'}</>}>
            <Comments postId={post.id} owner={author.id} />
          </Sheet>
        )}
      </PostActions>
    </article>
  );
}
