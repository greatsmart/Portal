'use client';

import { setVote } from '@/app/actions';
import { count } from '@/lib/catalog';
import type { Post } from '@/lib/types';
import { useVote } from './viewer';

/** "Take it or run": a one-tap opinion at the top of the comments on a home, a room or a car. The result shows after voting. */
export function TakeOrRun({ post }: { post: Pick<Post, 'id' | 'takes' | 'runs' | 'vote'> }) {
  const { vote, set } = useVote(post.id, post.vote, (take) => setVote(post.id, take));
  const takes = post.takes - Number(post.vote === true) + Number(vote === true);
  const runs = post.runs - Number(post.vote === false) + Number(vote === false);
  const share = takes + runs ? Math.round((takes / (takes + runs)) * 100) : 0;
  const voted = vote !== null;
  return (
    <div className="vote" role="group" aria-label="Would you take it or run?" data-voted={voted || undefined} style={{ '--takes': `${share}%` } as React.CSSProperties}>
      <button type="button" aria-pressed={vote === true} onClick={() => void set(true)}><span aria-hidden="true">😍</span> Take it{voted && <strong>{share}%</strong>}</button>
      <button type="button" aria-pressed={vote === false} onClick={() => void set(false)}><span aria-hidden="true">🏃</span> Run{voted && <strong>{100 - share}%</strong>}</button>
      {voted && <span className="sr">{count(takes + runs)} votes</span>}
    </div>
  );
}
