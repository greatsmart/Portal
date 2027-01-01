'use client';

import { setFollow, setLike, setSave } from '@/app/actions';
import { count } from '@/lib/catalog';
import { Icon } from './icons';
import { flyToSaved } from './fly';
import { Odometer } from './odometer';
import { say, useMark, useViewer } from './viewer';

export const useLike = (post: { id: string; liked: boolean }) => useMark(`like:${post.id}`, post.liked, (on) => setLike(post.id, on));

export function LikeButton({ post }: { post: { id: string; liked: boolean; likes: number } }) {
  const like = useLike(post);
  const total = post.likes + like.shift;
  return (
    <button type="button" className="act act-like" aria-pressed={like.on} onClick={() => void like.set(!like.on)}>
      <Icon name="heart" fill={like.on} /><span className="sr">Like, </span>{total > 0 ? <Odometer>{count(total)}</Odometer> : 'Like'}
    </button>
  );
}

export function SaveButton({ postId, saved, round = false }: { postId: string; saved: boolean; round?: boolean }) {
  const mark = useMark(`save:${postId}`, saved, (on) => setSave(postId, on));
  return (
    <button type="button" className={round ? 'round round-save' : 'act act-save'} aria-pressed={mark.on}
      onClick={(event) => {
        if (!mark.on) flyToSaved(event.currentTarget);
        else say('Removed from Saved.', () => void mark.set(true));
        void mark.set(!mark.on);
      }}>
      <span className="swap" data-on={mark.on || undefined}><Icon name="save" size={round ? 19 : 22} /><Icon name="save" fill size={round ? 19 : 22} /></span><span className="sr">Save</span>
    </button>
  );
}

export function ShareButton({ path, title }: { path: string; title: string }) {
  async function share() {
    const url = new URL(path, location.origin).href;
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title, url });
      else { await navigator.clipboard.writeText(url); say('Link copied.'); }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) say('We couldn’t copy the link. Copy it from the address bar.');
    }
  }
  return <button type="button" className="act" onClick={() => void share()}><Icon name="share" /><span className="act-word">Share</span></button>;
}

export function FollowButton({ person, follows, className = 'button button-small' }: { person: { id: string; name: string }; follows: boolean; className?: string }) {
  const mark = useMark(`follow:${person.id}`, follows, (on) => setFollow(person.id, on));
  if (useViewer()?.id === person.id) return null;
  return (
    <button type="button" className={`${className}${mark.on ? ' button-quiet' : ''}`} aria-pressed={mark.on} onClick={() => void mark.set(!mark.on)}>
      <span key={String(mark.on)} className="morph">{mark.on ? 'Following' : 'Follow'}</span><span className="sr"> {person.name}</span>
    </button>
  );
}

/** The follower total, kept in step with the button above. */
export function Followers({ person, follows, total }: { person: { id: string }; follows: boolean; total: number }) {
  const mark = useMark(`follow:${person.id}`, follows, async () => ({}));
  const now = total + mark.shift;
  return <><strong>{count(now)}</strong> {now === 1 ? 'follower' : 'followers'}</>;
}
