import Link from 'next/link';
import { Feed } from '@/components/feed';
import { HeroSearch } from '@/components/hero-search';
import { Icon, KindIcon } from '@/components/icons';
import { Avatar, PersonName } from '@/components/person';
import { RequestList } from '@/components/posts';
import { FollowButton } from '@/components/reactions';
import { Stories, type Story } from '@/components/stories';
import { CATEGORIES, CATEGORY_KEYS, plural, priceText } from '@/lib/catalog';
import { findRequests, getFeed, me, sellersToFollow } from '@/lib/data';
import { isLive, photoUrl } from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: PageProps<'/'>) {
  const { left, feed } = await searchParams;
  const following = feed === 'following';
  const [person, start, latest, requests, sellers] = await Promise.all([
    me(), getFeed({ following }), getFeed({}, undefined, 30), findRequests({}, 3), sellersToFollow(),
  ]);
  const stories: Story[] = [];
  for (const post of latest.items) {
    if (post.kind === 'request') continue;
    const story = stories.find((s) => s.author.id === post.author.id);
    if (!story) stories.push({ author: post.author, posts: [post] });
    else if (story.posts.length < 5) story.posts.push(post);
  }
  const showcase = latest.items.flatMap((p) => (p.listing?.photos.length ? [p.listing] : [])).slice(0, 3);
  const welcome = !person || !isLive;

  return (
    <>
      {left && <p className="wrap notice notice-good">Your account and everything you posted have been deleted.</p>}
      {welcome && (
        <section className="hero">
          <div className="wrap hero-in">
            <div>
              <h1>Homes, cars and good hands in <em>Port Harcourt</em></h1>
              <p>Follow the people who rent, sell and fix. Ask them anything, or post what you need and let them come to you.</p>
              <HeroSearch />
            </div>
            <ul className="hero-cards">
              {showcase.map((l) => (
                <li key={l.id}>
                  <img src={photoUrl(l.photos[0])} alt="" />
                  <span className="tag">{CATEGORIES[l.category].tag}</span>
                  <p className="price">{priceText(l.price, l.price_unit)}</p>
                  <Link href={`/listing/${l.id}`}>{l.title}</Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <div className="wrap home">
        <div className="home-main">
          <Stories stories={stories.slice(0, 15)} />
          <div className="compose">
            {person ? <Avatar person={person} /> : <span className="avatar avatar-m avatar-empty"><Icon name="user" /></span>}
            <Link className="compose-box" href="/post">What’s new{person ? `, ${person.name.split(' ')[0]}` : ''}?</Link>
            <div className="compose-kinds">
              <Link href="/post"><Icon name="photo" />Photo</Link>
              <Link href="/sell"><Icon name="tag" />Sell or rent out</Link>
              <Link href="/requests/new"><Icon name="ask" />Ask for something</Link>
            </div>
          </div>
          <nav className="tabs" aria-label="Feed">
            <Link href="/" scroll={false} aria-current={following ? undefined : 'page'}>Latest</Link>
            <Link href="/?feed=following" scroll={false} aria-current={following ? 'page' : undefined}>Following</Link>
          </nav>
          {start.items.length ? <Feed key={String(following)} start={start} filter={{ following }} /> : (
            <div className="empty">
              <p>{following ? 'Follow a few people and their posts will show up here.' : 'Nothing here yet. Be the first to post.'}</p>
              <Link className="button" href={following ? '/' : '/post'}>{following ? 'See the latest posts' : 'Post something'}</Link>
            </div>
          )}
        </div>

        <aside className="rail" aria-label="More on Portal">
          <section className="earn">
            <h2>Earn from what you own or do</h2>
            <p>List a flat, a car or your skill for free. Buyers write to you directly, and your page is easy to share.</p>
            <Link className="button" href="/sell">Start listing</Link>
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
          <section className="box">
            <h2>Browse by kind</h2>
            <nav className="kinds" aria-label="Categories">
              {CATEGORY_KEYS.map((key) => (
                <Link key={key} href={`/browse?category=${key}`}><span className={`kind-icon art-${key}`}><KindIcon category={key} /></span>{CATEGORIES[key].name}</Link>
              ))}
            </nav>
          </section>
          {requests.items.length > 0 && (
            <section className="box">
              <div className="section-head"><h2>Wanted now</h2><Link href="/requests">See all</Link></div>
              <RequestList items={requests.items} />
            </section>
          )}
          <p className="quiet">See it before you pay, and look for the Checked badge. <Link href="/safety">Safety advice</Link></p>
        </aside>
      </div>
    </>
  );
}
