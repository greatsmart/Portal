import type { Metadata } from 'next';
import { GoLive } from '@/components/go-live';
import { PostTabs } from '@/components/posts';
import { requireMe } from '@/lib/guard';

export const metadata: Metadata = { title: 'Go live' };

export default async function NewLive() {
  await requireMe('/live/new');
  return (
    <div className="narrow page">
      <PostTabs now="live" />
      <h1>Go live</h1>
      <p className="lead">Walk people through a flat, a car or a job while they ask questions.</p>
      <GoLive />
    </div>
  );
}
