'use client';

import { useEffect, useRef, useState } from 'react';
import { readLink, savePost } from '@/app/actions';
import { ActionForm, Submit } from './form';
import { PhotoPicker } from './photo-picker';
import { TagPeople } from './tag-people';
import { VideoPicker } from './video-picker';

export function PostForm({ userId, listings, start = '', from = '' }: { userId: string; listings: { id: string; title: string }[]; start?: string; from?: string }) {
  const [text, setText] = useState(start);
  const [video, setVideo] = useState(false);
  return (
    <ActionForm action={savePost} className="stack" draft="post">
      <FromElsewhere start={from} onWords={(words) => setText((now) => now.trim() ? now : words)} />
      <VideoPicker onChange={setVideo} />
      <label className="field">
        <span className="label">Say something about it</span>
        <span className="hint">Tag people with @ and topics with #.</span>
        <textarea name="body" rows={4} maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} />
      </label>
      <TagPeople text={text} onPick={setText} />
      {!video && <PhotoPicker userId={userId} hint="Up to 8. We remove the location stored inside each photo." />}
      {listings.length > 0 && (
        <label className="field">
          <span className="label">Tag one of your listings</span>
          <select name="tagged" defaultValue=""><option value="">No listing</option>{listings.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}</select>
        </label>
      )}
      <Submit win="Show them">{video ? 'Post reel' : 'Share post'}</Submit>
    </ActionForm>
  );
}

/** Starts a post from one that is already on TikTok, Instagram, X, Facebook or YouTube. */
function FromElsewhere({ start, onWords }: { start: string; onWords: (words: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ bad?: boolean; text: string } | null>(null);
  async function bring() {
    setBusy(true);
    const found = await readLink(input.current?.value ?? '').catch(() => ({ error: 'That didn’t work. Check your connection.' }) as Awaited<ReturnType<typeof readLink>>);
    setBusy(false);
    if (found.error) return setNote({ bad: true, text: found.error });
    if (input.current) input.current.value = found.url!;
    if (found.words) onWords(found.words);
    setNote({ text: found.words ? `We brought your words from ${found.site}. Now add the photo or video from your phone.` : `${found.site} doesn’t give us the words. Paste them below, then add the photo or video from your phone.` });
  }
  useEffect(() => { if (start) void bring(); }, []);
  return (
    <details className="report" open={Boolean(start)}>
      <summary>Already posted it on TikTok, Instagram or X?</summary>
      <div className="stack">
        <label className="field"><span className="label">Link to your post</span><span className="hint">Only bring your own posts. Yours will link back to it.</span>
          <input ref={input} name="source" inputMode="url" autoCapitalize="none" spellCheck={false} defaultValue={start} maxLength={2000} /></label>
        <button type="button" className="button button-quiet" disabled={busy} onClick={() => void bring()}>{busy ? 'Looking…' : 'Bring it in'}</button>
        <div aria-live="polite">{note && <p className={`notice ${note.bad ? 'notice-bad' : 'notice-good'}`}>{note.text}</p>}</div>
      </div>
    </details>
  );
}
