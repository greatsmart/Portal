import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { DataSaver, Reels, type ReelsPage } from '@/components/reels';
import { toTopic } from '@/lib/catalog';
import { getFeed, getPost, relationsTo } from '@/lib/data';
import { photoUrl } from '@/lib/supabase/config';
import type { Post, Reel } from '@/lib/types';

const asReel = (post: Post | null): post is Reel => Boolean(post?.video && post.poster && post.status === 'live');

export async function generateMetadata({ searchParams }: PageProps<'/reels'>): Promise<Metadata> {
  const { v } = await searchParams;
  const post = typeof v === 'string' ? await getPost(v) : null;
  if (!asReel(post)) return { title: 'Reels', description: 'Swipe through homes, rooms, cars, gadgets and good work.' };
  const title = `${post.author.name} on Portal`;
  return { title, description: post.body.slice(0, 180) || undefined, openGraph: { title, description: post.body.slice(0, 180), images: [photoUrl(post.poster)] } };
}

export default async function ReelsHome({ searchParams }: PageProps<'/reels'>) {
  const { v, feed, topic: raw } = await searchParams;
  const topic = toTopic(raw);
  const following = feed === 'following';
  const filter = { reels: true, following, topic };
  const [page, picked] = await Promise.all([getFeed(filter, undefined, 6), typeof v === 'string' ? getPost(v) : null]);
  const latest = page.items.filter(asReel);
  const items = asReel(picked) ? [picked, ...latest.filter((p) => p.id !== picked.id)] : latest;
  const start: ReelsPage = { items, more: page.more, before: page.items.at(-1)?.created_at ?? '' };
  const follows = await relationsTo(items.map((p) => p.author.id));
  return (
    <div className="reels-page">
      <h1 className="sr">Reels</h1>
      <nav className="reels-tabs" aria-label="Reels">
        <Link href="/reels" aria-current={following || topic ? undefined : 'page'}>Reels</Link>
        <Link href="/reels?feed=following" aria-current={following ? 'page' : undefined}>Following</Link>
        <Link href="/live">Live</Link>
        {topic && <Link href={`/reels?topic=${encodeURIComponent(topic)}`} aria-current="page">#{topic}</Link>}
        <Link className="reels-find" href="/browse"><Icon name="search" /><span className="sr">Search</span></Link>
      </nav>
      {items.length ? <Reels key={`${String(following)}${topic}${items[0].id}`} start={start} filter={filter} follows={follows} /> : (
        <div className="reels-empty">
          <p>{topic ? `No reels with #${topic} yet.` : following ? 'The people you follow haven’t posted a reel yet.' : 'No reels yet. Yours could be the first.'}</p>
          <Link className="button" href={following || topic ? '/reels' : '/post/new'}>{following || topic ? 'Watch other reels' : 'Post a reel'}</Link>
        </div>
      )}
      <DataSaver />
    </div>
  );
}
