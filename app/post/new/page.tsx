import type { Metadata } from 'next';
import { PostForm } from '@/components/post-form';
import { PostTabs } from '@/components/posts';
import { listingsBy } from '@/lib/data';
import { requireMe } from '@/lib/guard';
import { socialLink } from '@/lib/social';

export const metadata: Metadata = { title: 'Post a reel or an update' };

export default async function NewPost({ searchParams }: PageProps<'/post/new'>) {
  // Phones that have Portal on the home screen can send a post here from another app's Share button.
  const shared = await searchParams;
  const said = (key: string) => String(shared[key] ?? '').slice(0, 1000);
  const link = socialLink(`${said('url')} ${said('text')}`);
  const person = await requireMe('/post/new');
  const listings = await listingsBy(person.id);
  return (
    <div className="narrow page">
      <PostTabs now="post" />
      <h1>Post a reel or an update</h1>
      <p className="lead">Show the place, the car, the job you just finished, or a tip people can use.</p>
      <p className="quiet">Your first three posts wait until our team has looked at them. To offer a home, land, a room or a car, post a listing.</p>
      <PostForm userId={person.id} listings={listings.map(({ id, title }) => ({ id, title }))} start={said('text').replace(/https?:\/\/\S+/g, '').trim()} from={link?.url} />
    </div>
  );
}
