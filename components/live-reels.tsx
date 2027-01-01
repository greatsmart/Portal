import Link from 'next/link';
import { count } from '@/lib/catalog';
import { photoUrl } from '@/lib/supabase/config';
import type { Post } from '@/lib/types';
import { Icon } from './icons';
import type { LiveNow } from './stories';

/** Reels and live rooms side by side, each as tall as a phone screen. */
export const LiveReels = ({ reels, live }: { reels: Post[]; live: (LiveNow & { poster: string })[] }) => (
  <section className="strip">
    <div className="section-head"><h2>{live.length ? 'Live and reels' : 'Reels'}</h2><Link href="/reels">See all<Icon name="right" size={15} /></Link></div>
    <ul>
      {live.slice(0, 1).map((room) => (
        <li key={room.id}><Link href={`/live/${room.id}`}><img src={room.poster} alt="" loading="lazy" /><b className="live-mark">LIVE</b><span>{room.host.name}<small>Watch now</small></span></Link></li>
      ))}
      {reels.map((reel) => (
        <li key={reel.id}><Link href={`/reels?v=${reel.id}`}><img src={photoUrl(reel.poster!)} alt="" loading="lazy" /><i><Icon name="play" fill size={14} /></i>
          <span>{reel.author.name}<small><Icon name="heart" fill size={12} /><span className="sr">Likes: </span>{count(reel.likes)}</small></span></Link></li>
      ))}
    </ul>
  </section>
);
