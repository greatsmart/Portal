'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { moreFeed } from '@/app/actions';
import { count, priceText } from '@/lib/catalog';
import { photoUrl, videoUrl } from '@/lib/supabase/config';
import type { FeedFilter, FeedPage, Reel } from '@/lib/types';
import { Comments } from './comments';
import { Icon, KindIcon } from './icons';
import { Avatar } from './person';
import { usePlayback } from './playback';
import { FollowButton, SaveButton, ShareButton, useLike } from './reactions';
import { Rich } from './rich';
import { Sheet } from './sheet';
import { DeletePost, ReportBox } from './tools';
import { TakeOrRun } from './vote';
import { useViewer } from './viewer';

/** `before` is the time of the oldest reel fetched so far. */
export type ReelsPage = { items: Reel[]; more: boolean; before: string };

export function Reels({ start, filter, follows }: { start: ReelsPage; filter: FeedFilter; follows: string[] }) {
  const [items, setItems] = useState(start.items);
  const [more, setMore] = useState(start.more);
  const [before, setBefore] = useState(start.before);
  const [at, setAt] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  const loading = useRef(false);

  useEffect(() => {
    if (!more || loading.current || at < items.length - 3) return;
    loading.current = true;
    moreFeed(filter, before).then((page: FeedPage) => {
      setItems((now) => [...now, ...(page.items as Reel[]).filter((p) => !now.some((q) => q.id === p.id))]);
      setBefore(page.items.at(-1)?.created_at ?? before);
      setMore(page.more);
    }, () => {}).finally(() => { loading.current = false; });
  }, [at, items, more, before, filter]);

  const go = useCallback((by: 1 | -1) => {
    const box = list.current;
    box?.scrollTo({ top: (Math.round(box.scrollTop / box.clientHeight) + by) * box.clientHeight, behavior: 'smooth' });
  }, []);
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || (event.target as HTMLElement).closest('input, textarea, select')) return;
      if (event.key === 'ArrowDown') { event.preventDefault(); go(1); }
      if (event.key === 'ArrowUp') { event.preventDefault(); go(-1); }
    };
    addEventListener('keydown', press);
    return () => removeEventListener('keydown', press);
  }, [go]);

  return (
    <>
      <ol className="reels" ref={list} onScroll={(event) => {
        const box = event.currentTarget;
        const next = Math.round(box.scrollTop / box.clientHeight);
        if (next !== at) setAt(next);
      }}>
        {items.map((reel, i) => <ReelView key={reel.id} reel={reel} on={i === at} near={Math.abs(i - at) <= 1} follows={follows.includes(reel.author.id)} />)}
      </ol>
      <div className="reels-steps">
        <button type="button" className="round" disabled={at === 0} onClick={() => go(-1)}><Icon name="up" /><span className="sr">Previous reel</span></button>
        <button type="button" className="round" disabled={at >= items.length - 1} onClick={() => go(1)}><Icon name="down" /><span className="sr">Next reel</span></button>
      </div>
    </>
  );
}

function ReelView({ reel, on, near, follows }: { reel: Reel; on: boolean; near: boolean; follows: boolean }) {
  const { author, tagged } = reel;
  const viewer = useViewer();
  const { sound, saver, setSound } = usePlayback();
  const like = useLike(reel);
  const player = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLElement>(null);
  const lastTap = useRef(0);
  const single = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [paused, setPaused] = useState(false);
  const [started, setStarted] = useState(false);
  const [hearts, setHearts] = useState(0);
  const [whole, setWhole] = useState(false);
  const waits = saver && !started;
  const likes = reel.likes + like.shift;

  useEffect(() => {
    const video = player.current;
    if (!video) return;
    if (!on) { clearTimeout(single.current); video.pause(); video.currentTime = 0; setPaused(false); return; }
    if (waits || (matchMedia('(prefers-reduced-motion: reduce)').matches && !started)) { setPaused(true); return; }
    video.play().then(() => setPaused(false), () => setPaused(true));
  }, [on, waits, started]);

  function toggle() {
    const video = player.current;
    if (!video) return;
    if (video.paused && !started) setStarted(true);
    if (video.paused) video.play().then(() => setPaused(false), () => {});
    else { video.pause(); setPaused(true); }
  }
  // One tap pauses. Two quick taps like, so the first tap waits a moment to see if a second follows.
  function tap() {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      clearTimeout(single.current);
      setHearts((n) => n + 1);
      if (!like.on) void like.set(true);
      lastTap.current = 0;
      return;
    }
    lastTap.current = now;
    single.current = setTimeout(toggle, 280);
  }

  return (
    <li className="reel" inert={!on}>
      <div className="reel-stage">
        <video
          ref={player} src={near && !waits ? videoUrl(reel.video) : undefined} poster={photoUrl(reel.poster)} muted={!sound} loop playsInline preload={on ? 'auto' : 'metadata'}
          onTimeUpdate={(event) => { const v = event.currentTarget; if (bar.current && v.duration) bar.current.style.transform = `scaleX(${v.currentTime / v.duration})`; }}
        />
        <button type="button" className="reel-tap" onClick={(event) => (event.detail === 0 ? toggle() : tap())}>
          <span className="sr">{paused ? 'Play' : 'Pause'}</span>
          {paused && <span className="reel-play"><Icon name="play" fill size={40} />{waits && <small>Data saver is on. Tap to play.</small>}</span>}
        </button>
        {hearts > 0 && <span key={hearts} className="burst" aria-hidden="true"><Icon name="heart" fill size={130} /></span>}
        <button type="button" className="reel-sound" aria-pressed={sound} onClick={() => setSound(!sound)}>
          <Icon name={sound ? 'sound' : 'mute'} size={19} />{sound ? <span className="sr">Sound is on</span> : 'Tap for sound'}
        </button>

        <div className="reel-words">
          <p className="reel-by"><Link href={`/u/${author.handle}`}>@{author.handle}</Link>{author.is_checked && <span className="reel-checked"><Icon name="check" size={12} /><span className="sr">Checked</span></span>}</p>
          {reel.body && (
            <p className="reel-caption" data-whole={whole || undefined}>
              <Rich>{reel.body}</Rich>
              {!whole && reel.body.length > 90 && <button type="button" onClick={() => setWhole(true)}>more</button>}
            </p>
          )}
          {tagged && (
            <Link className="reel-listing" href={`/listing/${tagged.id}`}>
              {tagged.photos[0] ? <img src={photoUrl(tagged.photos[0])} alt="" /> : <span className={`art-${tagged.category}`}><KindIcon category={tagged.category} size={24} /></span>}
              <span><strong>{priceText(tagged.price, tagged.price_unit, tagged.currency)}</strong>{tagged.title}</span>
              <Icon name="right" size={18} />
            </Link>
          )}
          {tagged && <TakeOrRun post={reel} />}
        </div>
        <i className="reel-bar" aria-hidden="true"><b ref={bar} /></i>
      </div>

      <div className="reel-acts">
        <div className="reel-who">
          <Link href={`/u/${author.handle}`}><Avatar person={author} /><span className="sr">{author.name}</span></Link>
          <FollowButton person={author} follows={follows} className="reel-follow" />
        </div>
        <button type="button" className="act-like" aria-pressed={like.on} onClick={() => void like.set(!like.on)}><Icon name="heart" fill size={30} /><span className="sr">Like, </span>{count(likes)}</button>
        <Sheet className="" title="Comments" button={<><Icon name="comment" size={30} /><span className="sr">Comments, </span>{count(reel.comments)}</>}>
          <Comments postId={reel.id} owner={author.id} />
        </Sheet>
        <SaveButton postId={reel.id} saved={reel.saved} />
        <ShareButton path={`/reels?v=${reel.id}`} title={`${author.name} on Portal`} />
        <Sheet className="" title="Reel options" button={<><Icon name="more" size={28} /><span className="sr">Reel options</span></>}>
          {viewer?.id === author.id ? <DeletePost id={reel.id} /> : <ReportBox kind="post" target={reel.id} open />}
        </Sheet>
      </div>
    </li>
  );
}

export function DataSaver() {
  const { saver, setSaver } = usePlayback();
  return <button type="button" className="data-saver" aria-pressed={saver} onClick={() => setSaver(!saver)}>Data saver {saver ? 'on' : 'off'}</button>;
}
