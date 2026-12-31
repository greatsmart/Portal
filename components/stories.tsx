'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { placeText } from '@/lib/places';
import { CATEGORIES, postPath, priceText, timeAgo } from '@/lib/catalog';
import { photoUrl } from '@/lib/supabase/config';
import type { Person, Post } from '@/lib/types';
import { Icon, KindIcon } from './icons';
import { Avatar } from './person';

export type LiveNow = { id: string; host: Person };
export type Story = { author: Post['author']; posts: Post[] };
const seen = new Set<string>();

/** The latest from each seller, one tap at a time. */
export function Stories({ stories, live }: { stories: Story[]; live: LiveNow[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState<[number, number] | null>(null);
  const story = at && stories[at[0]];
  const post = story?.posts[at![1]];

  function show(s: number, p: number) {
    seen.add(stories[s].author.id);
    setAt([s, p]);
    if (!dialog.current?.open) dialog.current?.showModal();
  }
  function step(by: 1 | -1) {
    if (!at || !story) return;
    const [s, p] = at;
    if (story.posts[p + by]) return show(s, p + by);
    if (!stories[s + by]) { if (by === 1) dialog.current?.close(); return; }
    show(s + by, by === 1 ? 0 : stories[s + by].posts.length - 1);
  }
  const photo = post && (post.listing?.photos ?? (post.poster ? [post.poster] : post.photos))[0];

  return (
    <section className="stories" aria-label="Latest from sellers">
      <ul>
        <li><Link className="story story-add" href="/post/new"><span className="story-ring"><span className="story-plus"><Icon name="plus" size={28} /></span></span><span>Your post</span></Link></li>
        {live.map((room) => (
          <li key={room.id}><Link className="story story-live" href={`/live/${room.id}`}><span className="story-ring"><Avatar person={room.host} size="l" /><b>Live</b></span><span>{room.host.name}</span></Link></li>
        ))}
        {stories.map((one, i) => (
          <li key={one.author.id}>
            <button type="button" className="story" data-seen={seen.has(one.author.id) || undefined} onClick={() => show(i, 0)}>
              <span className="story-ring"><Avatar person={one.author} size="l" /></span><span>{one.author.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog} className="viewer" aria-label={story ? `Latest from ${story.author.name}` : 'Latest'} onClose={() => setAt(null)}
        onKeyDown={(event) => { if (event.key === 'ArrowRight') step(1); if (event.key === 'ArrowLeft') step(-1); }}
      >
        {story && post && (
          <div className="viewer-body">
            <div className="viewer-bars" aria-hidden="true">
              {story.posts.map((p, i) => (
                <span key={p.id} data-state={i < at[1] ? 'done' : i === at[1] ? 'now' : undefined}>
                  <i key={i === at[1] ? 'now' : 'other'} onAnimationEnd={() => step(1)} />
                </span>
              ))}
            </div>
            <header>
              <Avatar person={story.author} size="s" />
              <Link href={`/u/${story.author.handle}`}>{story.author.name}</Link>
              <span>{timeAgo(post.created_at)}</span>
              <button type="button" className="round" onClick={() => dialog.current?.close()}><Icon name="close" /><span className="sr">Close</span></button>
            </header>
            {photo
              ? <img key={post.id} src={photoUrl(photo)} alt={post.listing?.title ?? `Photo from ${story.author.name}`} />
              : <div className={`viewer-art art-${post.listing?.category ?? 'homes_rent'}`}>{post.listing ? <KindIcon category={post.listing.category} size={150} /> : <p>{post.body}</p>}</div>}
            <button type="button" className="viewer-back" onClick={() => step(-1)}><span className="sr">Previous</span></button>
            <button type="button" className="viewer-next" onClick={() => step(1)}><span className="sr">Next</span></button>
            <footer>
              {post.listing ? (
                <><p className="price">{priceText(post.listing.price, post.listing.price_unit, post.listing.currency)}</p><p>{post.listing.title}, {placeText(post.listing)}</p></>
              ) : photo && <p>{post.body}</p>}
              <Link className="button" href={post.video ? `/reels?v=${post.id}` : postPath(post)}>{post.listing ? `See this ${CATEGORIES[post.listing.category].property ? 'property' : 'offer'}` : post.video ? 'Watch the reel' : 'See the post'}</Link>
            </footer>
          </div>
        )}
      </dialog>
    </section>
  );
}
