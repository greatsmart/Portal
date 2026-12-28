import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/person';
import { MarkSeen } from '@/components/live';
import { postPath, timeAgo } from '@/lib/catalog';
import { getAlerts } from '@/lib/data';
import { requireMe } from '@/lib/guard';
import type { Alert } from '@/lib/types';

export const metadata: Metadata = { title: 'Activity' };

function what({ kind, post, comment }: Alert) {
  if (kind === 'follow' || !post) return 'followed you';
  const about = post.listing ? `“${post.listing.title}”` : post.request ? `“${post.request.title}”` : 'your post';
  if (kind === 'mention') return comment ? `tagged you in a comment: ${comment.body}` : `tagged you in a post: ${post.body}`;
  return kind === 'like' ? `liked ${about}` : `commented on ${about}: ${comment?.body ?? ''}`;
}

export default async function Activity() {
  await requireMe('/activity');
  const alerts = await getAlerts();
  return (
    <div className="narrow page">
      <h1>Activity</h1>
      {alerts.length ? (
        <ul className="inbox">
          {alerts.map((a) => (
            <li key={a.id} data-unread={!a.seen || undefined}>
              <Avatar person={a.actor} />
              <div><Link href={a.kind === 'follow' || !a.post ? `/u/${a.actor.handle}` : postPath(a.post)}><strong>{a.actor.name}</strong> {what(a)}</Link></div>
              <span className="quiet">{timeAgo(a.created_at)}</span>
            </li>
          ))}
        </ul>
      ) : <p className="empty">Nothing yet. Likes, comments, tags and new followers show up here.</p>}
      {alerts.some((a) => !a.seen) && <MarkSeen />}
    </div>
  );
}
