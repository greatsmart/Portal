import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { Avatar } from '@/components/person';
import { count } from '@/lib/catalog';
import { liveRooms } from '@/lib/live';
import { isLive } from '@/lib/supabase/config';

export const metadata: Metadata = { title: 'Live' };

export default function Live() {
  const rooms = isLive ? [] : liveRooms;
  return (
    <div className="dark-page">
      <div className="wrap page">
        <div className="section-head"><h1>Live now</h1><Link className="button" href="/live/new"><Icon name="live" size={20} />Go live</Link></div>
        <p className="lead">See the place, ask your questions and send a gift, before you leave the house.</p>
        {rooms.length > 0 && <p className="hint">This is a demo. The rooms and the people in them are made up.</p>}
        {rooms.length ? (
          <ul className="live-grid">
            {rooms.map((room) => (
              <li key={room.id}>
                <video src={room.video} poster={room.poster} muted autoPlay loop playsInline />
                <span className="live-mark">Live</span>
                <span className="room-count"><Icon name="user" size={15} />{count(room.watching)}<span className="sr"> watching</span></span>
                <div><p className="live-host"><Avatar person={room.host} size="s" />{room.host.name}</p><h2><Link href={`/live/${room.id}`}>{room.title}</Link></h2></div>
              </li>
            ))}
          </ul>
        ) : <div className="empty"><p>Nobody is live right now. Live broadcasts are opening soon, and you can practise with your camera today.</p><Link className="button" href="/reels">Watch reels</Link></div>}
      </div>
    </div>
  );
}
