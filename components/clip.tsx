'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { photoUrl, videoUrl } from '@/lib/supabase/config';
import { Icon } from './icons';
import { usePlayback } from './playback';

/** A reel inside the feed. It plays without sound while it is in view, and opens full screen when tapped. */
export function Clip({ id, video, poster, name }: { id: string; video: string; poster: string; name: string }) {
  const { saver } = usePlayback();
  const player = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const element = player.current;
    if (!element || saver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const watch = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setNear(true);
      if (entry.intersectionRatio >= 0.6) void element.play().catch(() => {});
      else element.pause();
    }, { threshold: [0, 0.6] });
    watch.observe(element);
    return () => watch.disconnect();
  }, [saver, near]);
  return (
    <Link className="clip" href={`/reels?v=${id}`} aria-label={`Watch the reel by ${name}`}>
      <video ref={player} src={near ? videoUrl(video) : undefined} poster={photoUrl(poster)} muted loop playsInline preload="none" />
      <span className="clip-mark"><Icon name="play" fill size={18} />Reel</span>
    </Link>
  );
}
