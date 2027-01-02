'use client';

import { say } from './viewer';

/** Sends a Portal post on to the owner's other pages. Each link opens that site with the words filled in, and the owner presses post. */
export function CrossPost({ path, words, fresh }: { path: string; words: string; fresh: boolean }) {
  const go = (make: (url: string, text: string) => string) => () => {
    const url = new URL(path, location.origin).href;
    window.open(make(encodeURIComponent(url), encodeURIComponent(words.slice(0, 200))), '_blank', 'noopener,noreferrer');
  };
  async function copy() {
    const text = `${words}\n${new URL(path, location.origin).href}`.trim();
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); say('Words and link copied. Paste them in Instagram or TikTok.'); }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) say('We couldn’t copy it. Copy the address of this page instead.');
    }
  }
  return (
    <section className="box cross-post">
      <h2>{fresh ? 'Posted. Put it on your other pages too' : 'Put this on your other pages'}</h2>
      <div className="deal-do">
        <button type="button" className="button button-quiet button-small" onClick={go((url, text) => `https://wa.me/?text=${text}%20${url}`)}>WhatsApp</button>
        <button type="button" className="button button-quiet button-small" onClick={go((url, text) => `https://x.com/intent/post?text=${text}&url=${url}`)}>X</button>
        <button type="button" className="button button-quiet button-small" onClick={go((url) => `https://www.facebook.com/sharer/sharer.php?u=${url}`)}>Facebook</button>
        <button type="button" className="button button-quiet button-small" onClick={() => void copy()}>Instagram, TikTok and others</button>
      </div>
    </section>
  );
}
