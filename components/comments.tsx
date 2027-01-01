'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { addComment, deleteComment, loadComments } from '@/app/actions';
import { timeAgo } from '@/lib/catalog';
import { isLive } from '@/lib/supabase/config';
import type { Comment } from '@/lib/types';
import { Avatar, PersonName } from './person';
import { Rich } from './rich';
import { TagPeople } from './tag-people';
import { ReportBox } from './tools';
import { say, useNeedsAccount, useViewer } from './viewer';

// Preview comments live in this tab only, so they are still there when a post is opened again.
const mine = new Map<string, Comment[]>();

export function Comments({ postId, owner, initial }: { postId: string; owner: string; initial?: Comment[] }) {
  const viewer = useViewer();
  const needsAccount = useNeedsAccount();
  const [items, setItems] = useState<Comment[] | null>(initial ?? null);
  const [text, setText] = useState('');
  const sending = useRef({ text: '', key: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let here = true;
    const kept = mine.get(postId) ?? [];
    if (initial) { if (kept.length) setItems([...initial, ...kept]); return; }
    loadComments(postId).then(
      (found) => { if (here) setItems([...found, ...kept]); },
      () => { if (here) setError('The comments didn’t load. Close this and try again.'); },
    );
    return () => { here = false; };
  }, [postId, initial]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (busy || needsAccount() || !viewer || !text.trim()) return;
    setBusy(true);
    setError('');
    // A retry of the same words carries the same key, so it can't post twice.
    if (sending.current.text !== text) sending.current = { text, key: crypto.randomUUID() };
    const result = await addComment(postId, text, sending.current.key).catch(() => ({ error: 'That didn’t send. Check your connection and try again.', id: undefined }));
    setBusy(false);
    if (!result.id) return setError(result.error ?? 'That didn’t send. Try again.');
    const added: Comment = { id: result.id, body: text.trim(), created_at: new Date().toISOString(), author: viewer };
    if (!isLive) mine.set(postId, [...(mine.get(postId) ?? []), added]);
    setItems((now) => [...(now ?? []), added]);
    sending.current.text = '';
    setText('');
  }
  const going = useRef(new Map<string, () => void>());
  // Anything still waiting to be deleted is deleted when the page or the panel closes.
  useEffect(() => {
    const now = going.current;
    const all = () => now.forEach((finish) => finish());
    addEventListener('pagehide', all);
    return () => { removeEventListener('pagehide', all); all(); };
  }, []);
  /** Hides the comment at once and deletes it a few seconds later, so a slip can be undone. */
  function remove(comment: Comment) {
    const place = items?.indexOf(comment) ?? -1;
    const back = () => setItems((now) => (now ? [...now.slice(0, place), comment, ...now.slice(place)] : now));
    const finish = () => {
      clearTimeout(timer);
      if (!going.current.delete(comment.id)) return;
      mine.set(postId, (mine.get(postId) ?? []).filter((c) => c.id !== comment.id));
      deleteComment(comment.id).catch(() => ({ error: 'That didn’t work. Check your connection and try again.' })).then((result) => { if (result.error) { back(); say(result.error); } });
    };
    const timer = setTimeout(finish, 6000);
    going.current.set(comment.id, finish);
    setItems((now) => now?.filter((c) => c.id !== comment.id) ?? null);
    say('Comment deleted.', () => { clearTimeout(timer); if (going.current.delete(comment.id)) back(); });
  }

  return (
    <div className="comments">
      {items === null && !error && <p className="quiet">Loading comments…</p>}
      {items?.length === 0 && <p className="quiet">No comments yet. Ask a question or say something kind.</p>}
      {items && items.length > 0 && (
        <ul>
          {items.map((c) => (
            <li key={c.id}>
              <Avatar person={c.author} size="s" />
              <div>
                <div className="bubble">
                  <Link href={`/u/${c.author.handle}`}><PersonName person={c.author} /></Link>
                  <p><Rich>{c.body}</Rich></p>
                </div>
                <div className="comment-foot">
                  <time dateTime={c.created_at} suppressHydrationWarning>{timeAgo(c.created_at)}</time>
                  {viewer && (viewer.id === c.author.id || viewer.id === owner) && <button type="button" onClick={() => remove(c)}>Delete</button>}
                  {viewer?.id !== c.author.id && <ReportBox kind="comment" target={c.id} short />}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <TagPeople text={text} onPick={setText} />
      <form className="comment-form" onSubmit={(event) => void send(event)}>
        {viewer && <Avatar person={viewer} size="s" />}
        <input value={text} onChange={(event) => setText(event.target.value)} maxLength={500} placeholder="Add a comment, tag with @" aria-label="Your comment" />
        <button className="button button-small" disabled={busy || !text.trim()}>Send</button>
      </form>
      {!isLive && <p className="hint">In this preview, only you can see your comments.</p>}
      <div aria-live="polite">{error && <p className="notice notice-bad">{error}</p>}</div>
    </div>
  );
}
