import Link from 'next/link';
import { CampusCards } from '@/components/campus-cards';
import { Feed } from '@/components/feed';
import { KindArt } from '@/components/icons';
import { LiveReels } from '@/components/live-reels';
import { NavonBox } from '@/components/navon-panel';
import { Avatar, PersonName } from '@/components/person';
import { RequestList } from '@/components/posts';
import { FollowButton } from '@/components/reactions';
import { Stories, type Story } from '@/components/stories';
import { SearchBar } from '@/components/topbar';
import { CATEGORIES, GROUPS, plural, type Group } from '@/lib/catalog';
import { campusCounts, findRequests, getFeed, me, sellersToFollow } from '@/lib/data';
import { liveRooms } from '@/lib/live';
import { EXPLORE } from '@/lib/menu';
import { myPlace } from '@/lib/my-place';
import { navonOn } from '@/lib/navon';
import { placeName } from '@/lib/places';
import { isLive } from '@/lib/supabase/config';
import type { FeedKind } from '@/lib/types';
import { isFeedKind } from '@/lib/where';

export const dynamic = 'force-dynamic';

const KINDS = EXPLORE.flatMap((group) => group.items).filter((item) => item.kind && !['requests', 'everything'].includes(item.kind));
const CHIPS: [FeedKind, string][] = [...(Object.keys(GROUPS) as Group[]).map((key): [FeedKind, string] => [key, GROUPS[key].name]), ['campus', 'Campus']];

export default async function Home({ searchParams }: PageProps<'/'>) {
  const { left, feed, kind: raw } = await searchParams;
  const following = feed === 'following';
  const kind = !following && isFeedKind(raw) ? raw : undefined;
  const place = await myPlace();
  const filter = { following, kind, place };
  const [person, start, latest, reels, requests, sellers, counts] = await Promise.all([
    me(), getFeed(filter), getFeed({}, undefined, 30), getFeed({ reels: true }, undefined, 8), findRequests({ country: place.country, city: place.city }, 3), sellersToFollow(), campusCounts(),
  ]);
  const stories: Story[] = [];
  for (const post of latest.items) {
    if (post.kind === 'request') continue;
    const story = stories.find((s) => s.author.id === post.author.id);
    if (!story) stories.push({ author: post.author, posts: [post] });
    else if (story.posts.length < 5) story.posts.push(post);
  }
  // Checked sellers come first, and the newest stays first within each half.
  stories.sort((a, b) => Number(b.author.is_checked) - Number(a.author.is_checked));
  const live = isLive ? [] : liveRooms;
  const navon = navonOn();

  const strip = (reels.items.length > 0 || live.length > 0) && <LiveReels reels={reels.items} live={live} />;
  const wanted = requests.items.length > 0 && (
    <section className="box">
      <div className="section-head"><h2>Wanted now</h2><Link href="/requests">See all</Link></div>
      <RequestList items={requests.items} small />
    </section>
  );
  const campus = (
    <section className="box">
      <h2>In school in Port Harcourt?</h2>
      <CampusCards counts={counts} />
    </section>
  );
  const people = sellers.length > 0 && (
    <section className="box">
      <h2>People to follow</h2>
      <ul className="follow-list">
        {sellers.map((s) => (
          <li key={s.id}>
            <Avatar person={s} />
            <div><Link href={`/u/${s.handle}`}><PersonName person={s} /></Link><p className="quiet">{s.trades.slice(0, 2).map((t) => CATEGORIES[t].name).join(' and ')} · {plural(s.followers, 'follower')}</p></div>
            <FollowButton person={s} follows={false} className="button button-quiet button-small" />
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div className="wrap home">
      <div className="home-main">
        {left && <p className="notice notice-good">Your account and everything you posted have been deleted.</p>}
        {person ? <h1 className="sr">Portal: homes, cars, gadgets and services near you</h1> : (
          <section className="welcome"><h1>Your next place is one swipe away</h1><p>Find homes, cars, gadgets and people who do good work, then message them directly.</p><Link className="button" href="/join">Join Portal</Link></section>
        )}
        <div className="phone-search"><SearchBar navon={navon} place={place} /></div>
        <div className="wide-only">{strip}</div>
        <nav className="chips" aria-label="Filter the feed">
          <Link href="/" scroll={false} aria-current={following || kind ? undefined : 'page'}>All</Link>
          {CHIPS.map(([key, name]) => <Link key={key} href={`/?kind=${key}`} scroll={false} aria-current={kind === key ? 'page' : undefined}>{name}</Link>)}
          <Link href="/?feed=following" scroll={false} aria-current={following ? 'page' : undefined}>Following</Link>
        </nav>
        {!kind && !following && (
          <div className="phone-only">
            <section className="by-kind">
              <div className="section-head"><h2>Browse by kind</h2><Link href="/browse">See all</Link></div>
              <nav className="kind-row" aria-label="Kinds">{KINDS.map((item) => <Link key={item.href} href={item.href}><span className="kind-icon"><KindArt kind={item.kind!} /></span>{item.name}</Link>)}</nav>
            </section>
            <Stories stories={stories.slice(0, 15)} live={live.map(({ id, host }) => ({ id, host }))} />
          </div>
        )}
        <h2 className="sr">{following ? 'From people you follow' : 'Latest posts'}</h2>
        {start.items.length ? (
          <Feed key={`${following}${kind}${Object.values(place).join()}`} start={start} filter={filter} between={kind || following ? [] : [strip, wanted, campus, people]} />
        ) : (
          <div className="empty">
            <p>{following ? 'Follow a few people and their posts will show up here.' : `Nothing ${kind ? `like this ` : ''}in ${placeName(place)} yet. Be the first to post, or look further away with the place button at the top.`}</p>
            <Link className="button" href={following || kind ? '/' : '/post'}>{following || kind ? 'See all posts' : 'Post something'}</Link>
          </div>
        )}
      </div>
      <aside className="rail" aria-label="More on Portal">
        {navon && <NavonBox />}
        {wanted}
        {people}
        {campus}
        <p className="quiet">See it before you pay, and look for the Checked badge. <Link href="/safety">Safety advice</Link></p>
      </aside>
    </div>
  );
}
