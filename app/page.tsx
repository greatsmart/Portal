import Link from 'next/link';
import { Clip } from '@/components/clip';
import { Feed } from '@/components/feed';
import { Win } from '@/components/form';
import { Find } from '@/components/find';
import { HeroSearch } from '@/components/hero-search';
import { Icon, KindArt } from '@/components/icons';
import { Avatar, PersonName } from '@/components/person';
import { RequestList } from '@/components/posts';
import { FollowButton } from '@/components/reactions';
import { Stories, type Story } from '@/components/stories';
import { CAMPUSES, CATEGORIES, CATEGORY_KEYS, count, plural, type Campus } from '@/lib/catalog';
import { findRequests, getFeed, me, sellersToFollow } from '@/lib/data';
import { liveRooms } from '@/lib/live';
import { navonOn } from '@/lib/navon';
import { isLive, photoUrl } from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

/** Fills the last row of kinds with the other ways in. */
const MORE = [['/campus', 'campus', 'Near my campus'], ['/requests', 'requests', 'What people want'], ['/browse', 'everything', 'See everything']] as const;

export default async function Home({ searchParams }: PageProps<'/'>) {
  const { left, feed } = await searchParams;
  const following = feed === 'following';
  const mine = await me();
  const [person, start, latest, reels, requests, sellers] = await Promise.all([
    mine, getFeed({ following }), getFeed({}, undefined, 30), getFeed({ reels: true }, undefined, 5), findRequests({ country: mine?.country ?? undefined }, 3), sellersToFollow(),
  ]);
  const stories: Story[] = [];
  for (const post of latest.items) {
    if (post.kind === 'request') continue;
    const story = stories.find((s) => s.author.id === post.author.id);
    if (!story) stories.push({ author: post.author, posts: [post] });
    else if (story.posts.length < 5) story.posts.push(post);
  }
  const live = isLive ? [] : liveRooms;
  const welcome = !person || !isLive;

  return (
    <>
      {left && <p className="wrap notice notice-good">Your account and everything you posted have been deleted.</p>}
      {welcome && (
        <section className="hero">
          <div className="wrap hero-in">
            <div className="hero-words">
              <h1>Your next place is <em>one swipe</em> away</h1>
              <p>Find homes, cars, gadgets and people who do good work, then message them directly.</p>
              <Find />
              <p className="hero-do">
                <Link className="button button-lime button-win" href="/browse"><Win win="Find your next one">Explore Portal</Win></Link>
                <Link className="button button-ghost" href="/reels"><Icon name="play" fill size={20} />Watch reels</Link>
              </p>
            </div>
            {reels.items.length > 0 && (
              <ul className="hero-reels">
                {reels.items.slice(0, 5).map((p, i) => (
                  <li key={p.id}>
                    {i === 0 ? <Clip id={p.id} video={p.video!} poster={p.poster!} name={p.author.name} /> : <Link className="clip" href={`/reels?v=${p.id}`}><img src={photoUrl(p.poster!)} alt={`Reel by ${p.author.name}`} /></Link>}
                    <p><Icon name="heart" fill size={15} />{count(p.likes)}</p>
                  </li>
                ))}
              </ul>
            )}
            <HeroSearch country={person?.country} city={person?.city} />
          </div>
        </section>
      )}

      <div className="wrap home">
        <div className="home-main">
          {!welcome && <Find />}
          <Stories stories={stories.slice(0, 15)} live={live.map(({ id, host }) => ({ id, host }))} />
          <div className="compose">
            {person ? <Avatar person={person} /> : <span className="avatar avatar-m avatar-empty"><Icon name="user" /></span>}
            <Link className="compose-box" href="/post/new">What’s new{person ? `, ${person.name.split(' ')[0]}` : ''}?</Link>
            <div className="compose-kinds">
              <Link href="/post/new"><Icon name="reels" />Reel</Link>
              <Link href="/live/new"><Icon name="live" />Go live</Link>
              <Link href="/sell"><Icon name="tag" />Sell</Link>
              <Link href="/requests/new"><Icon name="ask" />Ask</Link>
            </div>
          </div>
          {navonOn() && (
            <Link className="navon-card" href="/navon">
              <Icon name="spark" size={26} />
              <span><strong>Tell Navon what you need</strong><span>“A room near UNIPORT”, “a used laptop under 400k”. Our AI helper searches for you.</span></span>
            </Link>
          )}
          <nav className="tabs" aria-label="Feed">
            <Link href="/" scroll={false} aria-current={following ? undefined : 'page'}>Latest</Link>
            <Link href="/?feed=following" scroll={false} aria-current={following ? 'page' : undefined}>Following</Link>
          </nav>
          <h2 className="sr">{following ? 'From people you follow' : 'Latest posts'}</h2>
          {start.items.length ? <Feed key={String(following)} start={start} filter={{ following }} /> : (
            <div className="empty">
              <p>{following ? 'Follow a few people and their posts will show up here.' : 'Nothing here yet. Be the first to post.'}</p>
              <Link className="button" href={following ? '/' : '/post'}>{following ? 'See the latest posts' : 'Post something'}</Link>
            </div>
          )}
        </div>

        <aside className="rail" aria-label="More on Portal">
          {!isLive && (
            <section className="box ready-card">
              <h2>Would you use Portal?</h2>
              <p>It hasn’t opened yet. Four taps, no name needed.</p>
              <Link className="button button-win" href="/ready"><Win win="Be counted">I’m ready</Win></Link>
            </section>
          )}
          <section className="earn">
            <h2>In school in Port Harcourt?</h2>
            <p>Rooms, lodges and flatmates near your campus.</p>
            <nav className="schools" aria-label="Schools">{(Object.keys(CAMPUSES) as Campus[]).map((key) => <Link key={key} href={`/campus?school=${key}`}>{CAMPUSES[key].name}</Link>)}</nav>
          </section>
          {sellers.length > 0 && (
            <section className="box">
              <h2>People to follow</h2>
              <ul className="follow-list">
                {sellers.map((s) => (
                  <li key={s.id}>
                    <Avatar person={s} />
                    <div><Link href={`/u/${s.handle}`}><PersonName person={s} /></Link><p className="quiet">{plural(s.followers, 'follower')}</p></div>
                    <FollowButton person={s} follows={false} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="box box-anywhere">
            <h2>Works from anywhere</h2>
            <p>Tutors and online services for people in any country.</p>
            <p><Link href="/browse?remote=1">See who can help online</Link></p>
          </section>
          <section className="box">
            <h2>Browse by kind</h2>
            <nav className="kinds kinds-all" aria-label="Categories">
              {CATEGORY_KEYS.map((key) => (
                <Link key={key} href={`/browse?category=${key}`}><span className={`kind-icon art-${key}`}><KindArt kind={key} /></span>{CATEGORIES[key].name}</Link>
              ))}
              {MORE.map(([href, kind, name]) => <Link key={href} href={href}><span className={`kind-icon art-${kind}`}><KindArt kind={kind} /></span>{name}</Link>)}
            </nav>
          </section>
          {requests.items.length > 0 && (
            <section className="box">
              <div className="section-head"><h2>Wanted now</h2><Link href="/requests">See all</Link></div>
              <RequestList items={requests.items} near={Boolean(mine?.country)} />
            </section>
          )}
          <p className="quiet">See it before you pay, and look for the Checked badge. <Link href="/safety">Safety advice</Link></p>
        </aside>
      </div>
    </>
  );
}
