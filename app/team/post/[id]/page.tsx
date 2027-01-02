import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Decide } from '@/components/listing-check';
import { isId, plural, timeAgo } from '@/lib/catalog';
import { getPost, getRequest, openPostCheck, teamAccess } from '@/lib/data';
import { photoUrl, videoUrl } from '@/lib/supabase/config';

export const metadata: Metadata = { title: 'Check a post', robots: { index: false } };

export default async function CheckPost({ params }: PageProps<'/team/post/[id]'>) {
  const { id } = await params;
  if ((await teamAccess()) !== 'yes' || !isId(id)) notFound();
  const [post, check] = await Promise.all([getPost(id), openPostCheck(id)]);
  if (!post || !check) notFound();
  const request = post.request && await getRequest(post.request.id);
  const { author } = post;
  return (
    <div className="narrow page stack">
      <p><Link href="/team">Back to the team page</Link></p>
      <h1>{request ? 'Request' : post.video ? 'Reel' : 'Update'} from {author.name}</h1>
      <p>Sent {timeAgo(check.sent_at)} by <Link href={`/u/${author.handle}`}>{author.name}</Link>, who joined {timeAgo(check.joined)}. {plural(check.approved, 'post')} approved before.</p>
      {check.place && <p className="notice notice-bad">This may be offering a home, land, a room or a car. If it is, say no and ask them to post it as a listing, where we check their ID and papers.</p>}
      <div className="prose">{request ? <><h2>{request.title}</h2><p>{request.details}</p></> : <p>{post.body || 'No words.'}</p>}</div>
      {post.tagged && <p>It shows the listing <Link href={`/listing/${post.tagged.id}`}>{post.tagged.title}</Link>.</p>}
      {post.source && <p>It links to <a href={post.source} target="_blank" rel="noreferrer nofollow ugc">{post.source}</a></p>}
      {post.video && <video className="check-video" src={videoUrl(post.video)} poster={post.poster ? photoUrl(post.poster) : undefined} controls playsInline preload="metadata" />}
      {post.photos.length > 0 && <div className="id-photos">{post.photos.map((path, i) => <figure key={path}><img src={photoUrl(path)} alt={`Photo ${i + 1}`} /></figure>)}</div>}
      {check.reply && <blockquote>{check.reply}</blockquote>}
      <ul><li>Watch a video to the end, with the sound on.</li><li>Is it their own work, and does anything ask for money before a meeting?</li></ul>
      {check.status === 'waiting' ? <Decide id={id} post />
        : <p>{{ more: 'You asked for more', refused: 'You said no', approved: 'Approved' }[check.status]}{check.note && `: ${check.note}`}</p>}
    </div>
  );
}
