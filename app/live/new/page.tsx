import type { Metadata } from 'next';
import { GoLive } from '@/components/go-live';
import { PostTabs } from '@/components/posts';
import { requireMe } from '@/lib/guard';
import { myAccount } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Go live' };

export default async function NewLive() {
  await requireMe('/live/new');
  const account = await myAccount();
  return (
    <div className="narrow page">
      <PostTabs now="live" />
      <h1>Go live</h1>
      <p className="lead">Walk people through a flat, a car or a job while they ask questions.</p>
      {account?.minor ? <p className="notice">Going live opens when you turn 18. You can post reels today.</p> : <GoLive />}
    </div>
  );
}
