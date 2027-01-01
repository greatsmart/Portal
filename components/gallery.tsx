'use client';

import { useRef, useState } from 'react';
import { blur } from '@/lib/blur';
import { photoUrl } from '@/lib/supabase/config';
import { Icon } from './icons';

/** Swipe through photos. Tapping one opens `onOpen`; tapping twice calls `onLove`. */
export function Gallery({ photos, alt, onOpen, onLove, first = false }: {
  photos: string[]; alt: string; onOpen?: () => void; onLove?: () => void; first?: boolean;
}) {
  const strip = useRef<HTMLUListElement>(null);
  const waiting = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [at, setAt] = useState(0);
  const go = (step: number) => strip.current?.scrollBy({ left: step * strip.current.clientWidth, behavior: 'smooth' });
  function tap() {
    if (waiting.current) {
      clearTimeout(waiting.current);
      waiting.current = undefined;
      onLove?.();
    } else {
      waiting.current = setTimeout(() => { waiting.current = undefined; onOpen?.(); }, 280);
    }
  }
  return (
    <div className="gallery">
      <ul ref={strip} tabIndex={photos.length > 1 ? 0 : undefined} aria-label={photos.length > 1 ? `Photos of ${alt}` : undefined} onScroll={(event) => setAt(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}>
        {photos.map((path, i) => (
          <li key={path}>
            <img src={photoUrl(path)} alt={photos.length > 1 ? `${alt}, photo ${i + 1} of ${photos.length}` : alt}
              loading={first && i === 0 ? 'eager' : 'lazy'} fetchPriority={first && i === 0 ? 'high' : undefined} {...blur(path)} onClick={onLove ? tap : undefined} />
          </li>
        ))}
      </ul>
      {photos.length > 1 && (
        <>
          <span className="gallery-count" aria-hidden="true">{at + 1}/{photos.length}</span>
          <span className="gallery-dots" aria-hidden="true">{photos.map((path, i) => <i key={path} data-on={i === at || undefined} />)}</span>
          {at > 0 && <button type="button" className="round gallery-left" onClick={() => go(-1)}><Icon name="left" /><span className="sr">Previous photo</span></button>}
          {at < photos.length - 1 && <button type="button" className="round gallery-right" onClick={() => go(1)}><Icon name="right" /><span className="sr">Next photo</span></button>}
        </>
      )}
    </div>
  );
}
