'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { answerPostCheck, decideListing, decidePost, sendPapers } from '@/app/actions';
import type { Category } from '@/lib/catalog';
import { PAPERS, type MyCheck } from '@/lib/identity';
import { upload } from '@/lib/upload';
import { ActionForm, Submit } from './form';
import { shrink } from './photo-picker';

function PaperPhotos({ listing }: { listing: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function add(chosen: File[]) {
    setBusy(true);
    setError('');
    try {
      for (const file of chosen.slice(0, 6 - files.length)) {
        const path = await upload('papers', await shrink(file), listing);
        setFiles((before) => [...before, path]);
      }
    } catch { setError('That photo couldn’t be added. Take a new one and try again.'); }
    setBusy(false);
  }
  return (
    <div className="field">
      {files.map((path) => <input key={path} type="hidden" name="papers" value={path} />)}
      <button type="button" className="button button-quiet" disabled={busy || files.length >= 6} onClick={() => input.current?.click()}>{busy ? 'Adding…' : files.length ? `${files.length} added. Add more` : 'Add photos of the papers'}</button>
      <input ref={input} type="file" accept="image/*" multiple hidden aria-label="Photos of the papers"
        onChange={(event) => { const chosen = [...event.target.files ?? []]; event.target.value = ''; if (chosen.length) void add(chosen); }} />
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
    </div>
  );
}

const HEADS = { waiting: 'Your post is being reviewed', more: 'We need one more thing', refused: 'We can’t show this post yet', approved: '' };

/** What a seller sees on their own listing until the team has approved it. */
export function WaitingListing({ id, category, check }: { id: string; category: Category; check: MyCheck }) {
  const needsId = check.risky && !check.known;
  return (
    <section className="check-box" aria-labelledby="check-head">
      <h2 id="check-head">{HEADS[check.status]}</h2>
      <p>{check.status === 'waiting' ? 'Your account is fine. Only you can see this post until a person on our team has looked at it.' : 'Your account is fine. Here is what our team wrote:'}</p>
      {check.note && check.status !== 'waiting' && <blockquote>{check.note}</blockquote>}
      {check.risky && (
        <ol>
          <li>{check.known ? 'We know who you are. Done.' : check.identity === 'waiting' ? 'Your ID has arrived. We are looking at it.' : <><Link href="/account/checks">Send a photo of your ID</Link>. You do this once.</>}</li>
          <li>{PAPERS[category]} {check.papers > 0 && `We have ${check.papers} ${check.papers === 1 ? 'photo' : 'photos'}.`}</li>
        </ol>
      )}
      {(check.risky || check.status !== 'waiting') && (
        <ActionForm action={sendPapers} className="stack" clearWhenDone>
          <input type="hidden" name="id" value={id} />
          {check.risky && <PaperPhotos key={check.papers} listing={id} />}
          <label className="field"><span className="label">Anything our team should know?</span><textarea name="words" rows={2} maxLength={500} /></label>
          <Submit>{check.status === 'waiting' ? 'Send to the team' : 'Send it again'}</Submit>
        </ActionForm>
      )}
      <p className="quiet">{check.status === 'waiting' ? '' : 'You can also edit the post. It then comes back to us. '}{needsId ? 'It can’t show before we have your ID. ' : ''}Only our team can open your papers.</p>
    </section>
  );
}

/** The same for an update, a reel or a request. */
export function WaitingPost({ id, check, what }: { id: string; check: Pick<MyCheck, 'status' | 'note'>; what: 'post' | 'request' }) {
  const waiting = check.status === 'waiting';
  return (
    <section className="check-box" aria-labelledby="check-head">
      <h2 id="check-head">{waiting ? `Your ${what} is being reviewed` : HEADS[check.status].replace('post', what)}</h2>
      <p>{waiting ? `Your account is fine. Only you can see this ${what} until a person on our team has looked at it.` : 'Your account is fine. Here is what our team wrote:'}</p>
      {!waiting && <>
        <blockquote>{check.note}</blockquote>
        <ActionForm action={answerPostCheck} className="stack" clearWhenDone>
          <input type="hidden" name="id" value={id} />
          <label className="field"><span className="label">Your answer</span><textarea name="words" rows={2} minLength={5} maxLength={500} required /></label>
          <Submit>Send it again</Submit>
        </ActionForm>
        <p className="quiet">To change the words or photos, delete this {what} and make a new one.</p>
      </>}
    </section>
  );
}

/** The team's answer. Saying no needs a reason, because the seller reads it. */
export function Decide({ id, ready = true, post = false }: { id: string; ready?: boolean; post?: boolean }) {
  const action = post ? decidePost : decideListing;
  return (
    <div className="stack">
      {ready ? <ActionForm action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="answer" value="approve" /><Submit>Approve and show it</Submit></ActionForm>
        : <p className="notice notice-bad">You can’t approve this before you have confirmed who the seller is.</p>}
      <ActionForm action={action} className="stack">
        <input type="hidden" name="id" value={id} />
        <label className="field"><span className="label">What should they do, or why not?</span><textarea name="words" rows={3} minLength={5} maxLength={500} required /></label>
        <fieldset className="choice"><legend className="sr">Your answer</legend>
          <label className="tick"><input type="radio" name="answer" value="more" defaultChecked /> <span>Ask for more</span></label>
          <label className="tick"><input type="radio" name="answer" value="refuse" /> <span>Say no for now</span></label>
        </fieldset>
        <Submit className="button button-quiet">Send this answer</Submit>
      </ActionForm>
    </div>
  );
}
