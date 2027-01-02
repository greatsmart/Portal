import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Comments } from '@/components/comments';
import { WaitingPost } from '@/components/listing-check';
import { CrossPost } from '@/components/cross-post';
import { PostCard } from '@/components/post-card';
import { TeamButton } from '@/components/tools';
import { postPath } from '@/lib/catalog';
import { getComments, getPost, isTeam, myPostCheck } from '@/lib/data';
import { siteOf } from '@/lib/social';
import { photoUrl } from '@/lib/supabase/config';
import { myId } from '@/lib/supabase/server';

export async function generateMetadata({ params }: PageProps<'/p/[id]'>): Promise<Metadata> {
  const post = await getPost((await params).id);
  if (!post) return {};
  const title = `${post.author.name} on Portal`;
  const description = post.body.slice(0, 180) || undefined;
  return { title, description, openGraph: { title, description, images: post.poster ?? post.photos[0] ? [photoUrl(post.poster ?? post.photos[0])] : undefined } };
}

export default async function PostPage({ params, searchParams }: PageProps<'/p/[id]'>) {
  const post = await getPost((await params).id);
  if (!post) notFound();
  if (post.kind !== 'update') redirect(postPath(post));
  const [comments, team, id, { new: fresh }] = await Promise.all([getComments(post.id), isTeam(), myId(), searchParams]);
  const check = id === post.author.id && post.status === 'hidden' ? await myPostCheck(post.id) : null;
  return (
    <div className="column page">
      <p><Link href="/">Back to the feed</Link></p>
      <h1 className="sr">Post by {post.author.name}</h1>
      {check && check.status !== 'approved' ? <WaitingPost id={post.id} check={check} what="post" />
        : post.status === 'hidden' && <p className="notice notice-bad">This post isn’t showing while our team looks at it.</p>}
      {id === post.author.id && post.status === 'live' && <CrossPost path={postPath(post)} words={post.body} fresh={Boolean(fresh)} />}
      <PostCard post={post} first open />
      {post.source && <p><a href={post.source} target="_blank" rel="noreferrer nofollow ugc">See it on {siteOf(post.source)} too</a></p>}
      <section className="talk" id="comments">
        <h2>Comments</h2>
        <Comments postId={post.id} owner={post.author.id} initial={comments} />
      </section>
      {team && (
        <div className="team-tools">
          <h3>Portal team</h3>
          {post.status === 'hidden' && <p><Link href={`/team/post/${post.id}`} prefetch={false}>See if it waits for approval</Link></p>}
          <TeamButton action="hide_post" target={post.id} yes={post.status !== 'hidden'}>{post.status === 'hidden' ? 'Show post again' : 'Hide post'}</TeamButton>
        </div>
      )}
    </div>
  );
}
