import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Comments } from '@/components/comments';
import { PostCard } from '@/components/post-card';
import { TeamButton } from '@/components/tools';
import { postPath } from '@/lib/catalog';
import { getComments, getPost, isTeam } from '@/lib/data';
import { photoUrl } from '@/lib/supabase/config';

export async function generateMetadata({ params }: PageProps<'/p/[id]'>): Promise<Metadata> {
  const post = await getPost((await params).id);
  if (!post) return {};
  const title = `${post.author.name} on Portal`;
  const description = post.body.slice(0, 180) || undefined;
  return { title, description, openGraph: { title, description, images: post.poster ?? post.photos[0] ? [photoUrl(post.poster ?? post.photos[0])] : undefined } };
}

export default async function PostPage({ params }: PageProps<'/p/[id]'>) {
  const post = await getPost((await params).id);
  if (!post) notFound();
  if (post.kind !== 'update') redirect(postPath(post));
  const [comments, team] = await Promise.all([getComments(post.id), isTeam()]);
  return (
    <div className="column page">
      <p><Link href="/">Back to the feed</Link></p>
      <h1 className="sr">Post by {post.author.name}</h1>
      {post.status === 'hidden' && <p className="notice notice-bad">Portal has hidden this post while we look into a report.</p>}
      <PostCard post={post} first open />
      <section className="talk" id="comments">
        <h2>Comments</h2>
        <Comments postId={post.id} owner={post.author.id} initial={comments} />
      </section>
      {team && (
        <div className="team-tools">
          <h3>Portal team</h3>
          <TeamButton action="hide_post" target={post.id} yes={post.status !== 'hidden'}>{post.status === 'hidden' ? 'Show post again' : 'Hide post'}</TeamButton>
        </div>
      )}
    </div>
  );
}
