import type { Metadata } from 'next';
import Link from 'next/link';
import { Feed } from '@/components/feed';
import { getFeed } from '@/lib/data';
import { requireMe } from '@/lib/guard';

export const metadata: Metadata = { title: 'Saved' };

export default async function Saved() {
  await requireMe('/saved');
  const saved = await getFeed({ saved: true });
  return (
    <div className="column page">
      <h1>Saved</h1>
      <h2 className="sr">Your saved posts</h2>
      {saved.items.length ? <Feed start={saved} filter={{ saved: true }} /> : (
        <div className="empty"><p>Tap the bookmark on any post to keep it here. Only you can see this page.</p><Link className="button" href="/">See the latest posts</Link></div>
      )}
    </div>
  );
}
