'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { askNavon, type Said } from '@/app/navon/actions';
import { plural } from '@/lib/catalog';
import { Icon, KindArt } from './icons';
import { MessageSheet } from './message';
import { Checked } from './person';

type Answer = Exclude<Said, { error: string }>;
type Turn = { asked: string; said: Answer | null };
const STARTERS = ['2-bed in Woji under 1.5m', 'Used laptop under 400k', 'Car with a driver', 'A room near UNIPORT'];

/** Ask in plain words. The newest answer stays right under the box. `first` is asked straight away. */
export function Navon({ training, first = '' }: { training: boolean; first?: string }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const [keep, setKeep] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const started = useRef(false);

  async function ask(question: string) {
    const asked = question.trim();
    if (!asked || busy) return;
    const before = turns;
    setTurns([...before, { asked, said: null }]); setText(''); setError(''); setBusy(true);
    const words = [...before.flatMap((t) => [{ who: 'you', text: t.asked }, { who: 'navon', text: t.said!.text }]), { who: 'you', text: asked }];
    const said: Said = await askNavon(words, training && keep).catch(() => ({ error: 'The question wasn’t sent. Check your connection and try again.' }));
    if ('error' in said) { setTurns(before); setText(asked); setError(said.error); }
    else setTurns([...before, { asked, said }]);
    setBusy(false);
  }
  useEffect(() => {
    if (!first || started.current) return;
    started.current = true;
    void ask(first);
  });
  function submit(event: FormEvent) { event.preventDefault(); void ask(text); }

  return (
    <div className="navon">
      <form className="navon-ask" onSubmit={submit}>
        <input aria-label="What are you looking for?" maxLength={600} required value={text} enterKeyHint="send" autoComplete="off" autoFocus={!first}
          placeholder={turns.length ? 'Ask something else, or change it' : 'A room near UNIPORT under 250k'} onChange={(event) => setText(event.target.value)} />
        <button className="round" disabled={busy || !text.trim()}><Icon name="send" size={20} /><span className="sr">Ask Navon</span></button>
      </form>
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
      {training && (
        <label className="navon-keep"><input type="checkbox" checked={keep} onChange={(event) => setKeep(event.target.checked)} />
          <span>Keep this chat to train Navon. Leave out names, phone numbers and addresses. <Link href="/privacy#navon">How this works</Link></span></label>
      )}
      {!turns.length && (
        <div><p className="quiet">Try asking Navon:</p><div className="picks-row">{STARTERS.map((s) => <button key={s} type="button" onClick={() => void ask(s)}>{s}</button>)}</div></div>
      )}
      <ol aria-live="polite">
        {turns.toReversed().map(({ asked, said }, i) => (
          <li key={turns.length - i}>
            <p className="navon-asked"><span className="sr">You asked: </span>{asked}</p>
            {!said ? <p className="navon-busy"><Icon name="spark" size={20} />Navon is looking…</p> : (
              <>
                <p>{said.text}</p>
                {said.found && (
                  <section className="navon-found">
                    <h3><Icon name="spark" size={19} />{!said.found.length ? 'Nothing on Portal matches yet' : said.more ? 'The first matches' : `Found ${plural(said.found.length, said.close ? 'close match' : 'match', said.close ? 'close matches' : 'matches')}`}</h3>
                    <p className="quiet">{said.looked}</p>
                    <ul>{said.found.map((f) => (
                      <li key={f.id}>
                        {f.photo ? <img src={f.photo} alt="" loading="lazy" /> : <span className="navon-art"><KindArt kind={f.category} /></span>}
                        <div>{f.checked && <Checked />}<h4><Link href={`/listing/${f.id}`}>{f.title}</Link></h4><p><strong>{f.price}</strong></p><p className="quiet">{f.about}</p></div>
                        <MessageSheet to={f.seller} listing={f} label="Message" />
                      </li>
                    ))}</ul>
                    {said.tip && <p className="navon-tip"><Icon name="bulb" size={18} />{said.tip}</p>}
                    {said.more && <Link href={said.more}>See all of them</Link>}
                    {!said.found.length && <Link href="/requests/new">Post a request, so sellers can come to you</Link>}
                  </section>
                )}
              </>
            )}
          </li>
        ))}
      </ol>
      <p className="hint">Navon is an AI and can make mistakes. It doesn’t check sellers, so see it before you pay.</p>
    </div>
  );
}
