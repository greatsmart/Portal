'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { askNavon, type Said } from '@/app/navon/actions';
import { KindIcon } from './icons';

type Answer = Exclude<Said, { error: string }>;
type Line = { who: 'you' | 'navon' } & Answer;
const STARTERS = ['A two-bedroom flat in Woji under 1.5 million', 'A room near UNIPORT', 'Somebody to repair my phone screen'];

export function Navon({ training }: { training: boolean }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [text, setText] = useState('');
  const [keep, setKeep] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (lines.length) end.current?.scrollIntoView({ block: 'nearest' }); }, [lines, busy]);

  async function ask(question: string) {
    const asked = question.trim();
    if (!asked || busy) return;
    const before = lines;
    const now: Line[] = [...before, { who: 'you', text: asked }];
    setLines(now); setText(''); setError(''); setBusy(true);
    const said: Said = await askNavon(now.map((l) => ({ who: l.who, text: l.text })), training && keep)
      .catch(() => ({ error: 'The question wasn’t sent. Check your connection and try again.' }));
    if ('error' in said) { setLines(before); setText(asked); setError(said.error); }
    else setLines([...now, { who: 'navon', ...said }]);
    setBusy(false);
  }
  function submit(event: FormEvent) { event.preventDefault(); void ask(text); }

  return (
    <>
      {!lines.length && <div className="quick navon-start">{STARTERS.map((s) => <button key={s} type="button" onClick={() => ask(s)}>{s}</button>)}</div>}
      <ol className="chat" aria-live="polite">
        {lines.map((l, i) => (
          <li key={i} className={l.who === 'you' ? 'mine' : undefined}>
            <span className="sr">{l.who === 'you' ? 'You' : 'Navon'}:</span>
            <p className="body">{l.text}</p>
            {l.found && (
              <div className="navon-found">
                <p className="quiet">{l.found.length ? (l.close ? 'Nothing matched every word. Close to it:' : 'On Portal now:') : 'Nothing on Portal matches yet:'} {l.looked}</p>
                <ul>{l.found.map((f) => (
                  <li key={f.id}><Link href={`/listing/${f.id}`}>
                    {f.photo ? <img src={f.photo} alt="" loading="lazy" /> : <span className={`navon-art art-${f.category}`}><KindIcon category={f.category} /></span>}
                    <span><strong>{f.title}</strong><span>{f.price}</span><span className="quiet">{f.about}</span></span>
                  </Link></li>
                ))}</ul>
                {l.more && <Link href={l.more}>See all of them</Link>}
                {!l.found.length && <Link href="/requests/new">Post a request, so sellers can come to you</Link>}
              </div>
            )}
          </li>
        ))}
        {busy && <li><p className="body">Navon is looking…</p></li>}
      </ol>
      <form className="reply" onSubmit={submit}>
        {error && <p className="notice notice-bad" role="alert">{error}</p>}
        <label className="field"><span className="label">What are you looking for?</span>
          <textarea rows={2} maxLength={600} required value={text} onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && window.matchMedia('(pointer: fine)').matches) { event.preventDefault(); void ask(text); } }} />
        </label>
        {training && (
          <label className="navon-keep"><input type="checkbox" checked={keep} onChange={(event) => setKeep(event.target.checked)} />
            <span>Keep this chat to train Navon. Leave out names, phone numbers and addresses. <Link href="/privacy#navon">How this works</Link></span></label>
        )}
        <button className="button" disabled={busy || !text.trim()}>Ask Navon</button>
      </form>
      <div ref={end} />
    </>
  );
}
