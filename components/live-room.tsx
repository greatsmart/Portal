'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { count, priceText } from '@/lib/catalog';
import { DAILY_POINTS, GIFTS, type Gift } from '@/lib/gifts';
import type { LiveRoom, Said } from '@/lib/live';
import { photoUrl } from '@/lib/supabase/config';
import type { Person } from '@/lib/types';
import { Icon, KindIcon } from './icons';
import { Avatar } from './person';
import { FollowButton, ShareButton } from './reactions';
import { Rich } from './rich';
import { Sheet } from './sheet';
import { TagPeople } from './tag-people';
import { say, useNeedsAccount, useViewer } from './viewer';

type Line = Said & { id: number };
type Shown = { id: number; who: Person; gift: Gift; times: number };

let points = DAILY_POINTS;

/** A live room. In the preview the video and the other people are made up; your own taps are real. */
export function LiveRoomView({ room, follows }: { room: LiveRoom; follows: boolean }) {
  const viewer = useViewer();
  const needsAccount = useNeedsAccount();
  const next = useRef(1000);
  const [lines, setLines] = useState<Line[]>(() => room.script.slice(0, 3).map((said, id) => ({ ...said, id })));
  const [watching, setWatching] = useState(room.watching);
  const [text, setText] = useState('');
  const [hearts, setHearts] = useState<{ id: number; x: number; hue: number }[]>([]);
  const [gift, setGift] = useState<Shown | null>(null);
  const [left, setLeft] = useState(points);
  const [fans, setFans] = useState<Record<string, { who: Person; points: number }>>({});
  const player = useRef<HTMLVideoElement>(null);
  const clearGift = useRef<ReturnType<typeof setTimeout>>(undefined);

  const add = useCallback((said: Said) => setLines((now) => [...now.slice(-40), { ...said, id: next.current++ }]), []);
  const thank = useCallback((who: Person, sent: Gift) => {
    setFans((now) => ({ ...now, [who.id]: { who, points: (now[who.id]?.points ?? 0) + sent.points } }));
    setGift((now) => ({ id: next.current++, who, gift: sent, times: now?.who.id === who.id && now.gift.key === sent.key ? now.times + 1 : 1 }));
    clearTimeout(clearGift.current);
    clearGift.current = setTimeout(() => setGift(null), 3500);
  }, []);
  const love = useCallback(() => {
    const id = next.current++;
    setHearts((now) => [...now.slice(-14), { id, x: Math.random() * 60, hue: id % 4 }]);
    setTimeout(() => setHearts((now) => now.filter((h) => h.id !== id)), 2200);
  }, []);

  useEffect(() => {
    let at = 3;
    const talk = setInterval(() => {
      const said = room.script[at++ % room.script.length];
      add(said);
      const sent = said.gift && GIFTS.find((g) => g.sign === said.gift);
      if (sent) thank(said.who, sent);
    }, 3200);
    const people = setInterval(() => setWatching((n) => Math.max(20, n + Math.round(Math.random() * 9 - 4))), 2600);
    const likes = matchMedia('(prefers-reduced-motion: reduce)').matches ? undefined : setInterval(love, 1500);
    void player.current?.play().catch(() => {});
    return () => { clearInterval(talk); clearInterval(people); clearInterval(likes); clearTimeout(clearGift.current); };
  }, [room, add, thank, love]);

  function send(words: string) {
    if (!words.trim() || needsAccount() || !viewer) return;
    add({ who: viewer, text: words.trim() });
    setText('');
  }
  function give(sent: Gift) {
    if (needsAccount() || !viewer) return;
    if (points < sent.points) return say('You’ve used today’s points. You get more tomorrow.');
    points -= sent.points;
    setLeft(points);
    add({ who: viewer, text: `sent ${sent.name}`, gift: sent.sign });
    thank(viewer, sent);
    setTimeout(() => add({ who: room.host, text: `@${viewer.handle} ${sent.points >= 50 ? 'you are too much! Thank you 😭' : 'thank you!'} ${sent.sign}` }), 1400);
  }
  const top = Object.values(fans).sort((a, b) => b.points - a.points).slice(0, 3);
  const pinned = room.listings[0];

  return (
    <section className="room" aria-label={`Live with ${room.host.name}`}>
      <div className="room-stage">
        <video ref={player} src={room.video} poster={room.poster} muted loop playsInline autoPlay />
        <button type="button" className="room-tap" onDoubleClick={love}><span className="sr">Double-tap to send a heart</span></button>
        <header>
          <div className="room-host">
            <Link href={`/u/${room.host.handle}`}><Avatar person={room.host} size="s" /></Link>
            <div><Link href={`/u/${room.host.handle}`}>{room.host.name}</Link><small>{room.host.is_checked ? 'Checked seller' : `@${room.host.handle}`}</small></div>
            <FollowButton person={room.host} follows={follows} className="room-follow" />
          </div>
          <span className="live-mark">Live</span>
          <span className="room-count"><Icon name="user" size={15} />{count(watching)}<span className="sr"> watching</span></span>
          <Link className="round" href="/live"><Icon name="close" /><span className="sr">Leave</span></Link>
        </header>
        {top.length > 0 && (
          <p className="room-fans"><span>Top fans</span>{top.map((f) => <span key={f.who.id} title={`${f.who.name}, ${f.points} points`}><Avatar person={f.who} size="s" />{f.points}</span>)}</p>
        )}
        {gift && (
          <div className="room-gift" key={`${gift.who.id}${gift.gift.key}${gift.times}`} role="status">
            <Avatar person={gift.who} size="s" />
            <span><strong>{gift.who.name}</strong>sent {gift.gift.name}</span>
            <b aria-hidden="true">{gift.gift.sign}</b>{gift.times > 1 && <em>x{gift.times}</em>}
          </div>
        )}
        <div className="room-hearts" aria-hidden="true">{hearts.map((h) => <span key={h.id} data-hue={h.hue} style={{ right: h.x }}><Icon name="heart" fill size={30} /></span>)}</div>
        <button type="button" className="room-love" onClick={love}><Icon name="heart" fill size={28} /><span className="sr">Send a heart</span></button>

        <div className="room-bottom">
          <p className="room-title">{room.title}</p>
          <ol className="room-chat">
            {lines.slice(-7).map((line) => (
              <li key={line.id} data-gift={line.gift ? true : undefined}>
                <Avatar person={line.who} size="s" />
                <p><strong>{line.who.name}{line.who.id === room.host.id && <i>Host</i>}</strong><Rich>{line.text}</Rich> {line.gift}</p>
              </li>
            ))}
          </ol>
          {pinned && (
            <Link className="reel-listing" href={`/listing/${pinned.id}`}>
              {pinned.photos[0] ? <img src={photoUrl(pinned.photos[0])} alt="" /> : <span className={`art-${pinned.category}`}><KindIcon category={pinned.category} size={24} /></span>}
              <span><strong>{priceText(pinned.price, pinned.price_unit, pinned.currency)}</strong>{pinned.title}</span><Icon name="right" size={18} />
            </Link>
          )}
          <ul className="room-asks">{room.asks.map((ask) => <li key={ask}><button type="button" onClick={() => send(ask)}>{ask}</button></li>)}</ul>
          <TagPeople text={text} onPick={setText} />
          <form className="room-form" onSubmit={(event: FormEvent) => { event.preventDefault(); send(text); }}>
            <input value={text} onChange={(event) => setText(event.target.value)} maxLength={200} placeholder="Say something, or tag with @" aria-label="Your message to the room" />
            {text.trim() ? <button className="round room-send"><Icon name="share" size={20} /><span className="sr">Send</span></button> : (
              <>
                <Sheet className="round" title="In this live" button={<><Icon name="tag" /><span className="sr">Listings in this live</span></>}>
                  <ul className="follow-list">
                    {room.listings.map((l) => (
                      <li key={l.id}>
                        {l.photos[0] && <img className="thumb" src={photoUrl(l.photos[0])} alt="" />}
                        <div><Link href={`/listing/${l.id}`}>{l.title}</Link><p className="quiet">{priceText(l.price, l.price_unit, l.currency)}, {l.city}</p></div>
                      </li>
                    ))}
                  </ul>
                </Sheet>
                <Sheet className="round room-give" title="Send a gift" button={<><Icon name="gift" /><span className="sr">Send a gift</span></>}>
                  <p className="gift-points"><strong>{left}</strong> points left today</p>
                  <ul className="gifts">
                    {GIFTS.map((g) => (
                      <li key={g.key}><button type="button" disabled={left < g.points} onClick={() => give(g)}><b aria-hidden="true">{g.sign}</b>{g.name}<small>{g.points}</small></button></li>
                    ))}
                  </ul>
                  <p className="hint">Gifts are free. You get {DAILY_POINTS} points every day, and they can’t be bought or turned into money. For people aged 18 and over.</p>
                </Sheet>
              </>
            )}
          </form>
        </div>
      </div>
      <aside className="room-side">
        <ShareButton path={`/live/${room.id}`} title={room.title} />
        <p>Never pay during a live. See it in person first.</p>
      </aside>
    </section>
  );
}
