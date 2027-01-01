'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import { Navon } from './navon';

/** Opens Navon over the page, with a question already asked when there is one. */
export const askNavonAbout = (words = '') => dispatchEvent(new CustomEvent('portal:navon', { detail: words }));

/** Navon's panel: from the bottom on phones, in the middle on larger screens. It is on every page. */
export function NavonPanel({ member, training }: { member: boolean; training: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [asked, setAsked] = useState<{ words: string; n: number } | null>(null);
  useEffect(() => {
    const open = (event: Event) => {
      if (!member) { router.push('/sign-in?next=/navon'); return; }
      setAsked((now) => ({ words: (event as CustomEvent<string>).detail, n: (now?.n ?? 0) + 1 }));
      if (!dialog.current?.open) dialog.current?.showModal();
    };
    addEventListener('portal:navon', open);
    return () => removeEventListener('portal:navon', open);
  }, [member, router]);
  return (
    <dialog ref={dialog} className="sheet navon-sheet" aria-label="Ask Navon" onClose={(event) => { if (event.target === dialog.current) setAsked(null); }}
      onClick={(event) => { if (event.target === dialog.current || (event.target as Element).closest('a[href]')) dialog.current?.close(); }}>
      {asked && (
        <div className="sheet-body">
          <div className="sheet-top"><h2><Icon name="spark" size={26} />Ask Navon <span className="tag">AI helper</span></h2>
            <button type="button" className="round" onClick={() => dialog.current?.close()}><Icon name="close" /><span className="sr">Close</span></button></div>
          <Navon key={asked.n} training={training} first={asked.words} />
        </div>
      )}
    </dialog>
  );
}

/** A small box at the side of the page. Sending it opens the panel. */
export function NavonBox() {
  const [words, setWords] = useState('');
  return (
    <section className="box navon-box">
      <header><span><Icon name="spark" /></span><div><h2>Ask Navon</h2><p className="quiet">Portal’s AI helper</p></div></header>
      <form onSubmit={(event) => { event.preventDefault(); askNavonAbout(words.trim()); setWords(''); }}>
        <textarea rows={2} maxLength={600} aria-label="What do you need?" placeholder="Describe what you need…" value={words} onChange={(event) => setWords(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} />
        <button className="round"><Icon name="send" size={20} /><span className="sr">Ask Navon</span></button>
      </form>
      <div className="picks-row">{['Room near UNIPORT', 'Laptop under 400k'].map((text) => <button key={text} type="button" onClick={() => askNavonAbout(text)}>{text}</button>)}</div>
    </section>
  );
}
