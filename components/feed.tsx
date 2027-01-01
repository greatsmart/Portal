'use client';

import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { moreFeed } from '@/app/actions';
import type { FeedFilter, FeedPage } from '@/lib/types';
import { PostCard } from './post-card';

/** Loads older posts as the reader nears the end. The button works when scrolling doesn't trigger it. */
export function Feed({ start, filter, between = [] }: { start: FeedPage; filter: FeedFilter; /** What to show after the 1st, 3rd, 5th… post on screens without room for it at the side. */ between?: ReactNode[] }) {
  const [older, setOlder] = useState<FeedPage>({ items: [], more: start.more });
  const [state, setState] = useState<'ready' | 'busy' | 'failed'>('ready');
  const end = useRef<HTMLButtonElement>(null);
  const items = [...start.items, ...older.items.filter((p) => !start.items.some((q) => q.id === p.id))];
  const last = items.at(-1)?.created_at;

  async function load() {
    if (state === 'busy' || !last) return;
    setState('busy');
    try {
      const page = await moreFeed(filter, last);
      setOlder((now) => ({ items: [...now.items, ...page.items], more: page.more }));
      setState('ready');
    } catch {
      setState('failed');
    }
  }
  const loadNow = useRef(load);
  useEffect(() => { loadNow.current = load; });
  useEffect(() => {
    const button = end.current;
    if (!button) return;
    const seen = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) void loadNow.current(); }, { rootMargin: '600px' });
    seen.observe(button);
    return () => seen.disconnect();
  }, [older.items.length, older.more]);

  return (
    <div className="feed">
      {items.map((post, i) => (
        <Fragment key={post.id}>
          <PostCard post={post} first={i === 0} />
          {i % 2 === 0 && between[i / 2] && <div className="between">{between[i / 2]}</div>}
        </Fragment>
      ))}
      {older.more ? (
        <button ref={end} type="button" className="button button-quiet button-wide" disabled={state === 'busy'} onClick={() => void load()}>
          {state === 'busy' ? 'Loading…' : state === 'failed' ? 'That didn’t load. Try again' : 'Show more'}
        </button>
      ) : items.length > 3 && <p className="quiet feed-end">You’re all caught up.</p>}
    </div>
  );
}
