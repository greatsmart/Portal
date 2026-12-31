import type { Metadata } from 'next';
import { PostForm } from '@/components/post-form';
import { PostTabs } from '@/components/posts';
import { listingsBy } from '@/lib/data';
import { requireMe } from '@/lib/guard';

export const metadata: Metadata = { title: 'Post a reel or an update' };

export default async function NewPost() {
  const person = await requireMe('/post/new');
  const listings = await listingsBy(person.id);
  return (
    <div className="narrow page">
      <PostTabs now="post" />
      <h1>Post a reel or an update</h1>
      <p className="lead">Show the place, the car, the job you just finished, or a tip people can use.</p>
      <PostForm userId={person.id} listings={listings.map(({ id, title }) => ({ id, title }))} />
    </div>
  );
}
