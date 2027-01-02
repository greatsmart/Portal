import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar } from '@/components/person';
import { MarkSeen } from '@/components/live';
import { postPath, timeAgo } from '@/lib/catalog';
import { getAlerts } from '@/lib/data';
import { requireMe } from '@/lib/guard';
import type { Alert } from '@/lib/types';

export const metadata: Metadata = { title: 'Activity' };

function what({ kind, post, comment, deal }: Alert) {
  if (kind === 'deal') return deal ? deal.on_hold ? `and you have a deal that our team is checking: ${deal.title}` : `${{ proposed: 'sent you a deal to accept', agreed: 'accepted the deal', done: 'and you finished a deal', declined: 'declined the deal', cancelled: 'cancelled the deal' }[deal.status]}: ${deal.title}` : 'changed a deal';
  if (kind === 'check' && post && !post.listing) return `looked at your ${post.request ? `request “${post.request.title}”` : 'post'}. Open it to see the answer`;
  if (kind === 'check') return post?.listing ? `looked at your listing “${post.listing.title}”. Open it to see the answer` : 'looked at a listing you have deleted';
  if (kind === 'match') return post?.listing ? `posted something you are looking for: ${post.listing.title}` : 'posted something you were looking for. It is no longer available';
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
      <p className="lead"><Link href="/account/searches">Saved searches and emails</Link></p>
      {alerts.length ? (
        <ul className="inbox">
          {alerts.map((a) => (
            <li key={a.id} data-unread={!a.seen || undefined}>
              {a.kind === 'check' ? <span className="avatar avatar-m tone-0" aria-hidden="true">P</span> : <Avatar person={a.actor} />}
              <div><Link href={a.deal ? `/deals/${a.deal.id}` : a.kind === 'follow' || !a.post ? `/u/${a.actor.handle}` : postPath(a.post)}><strong>{a.kind === 'check' ? 'The Portal team' : a.actor.name}</strong> {what(a)}</Link></div>
              <span className="quiet">{timeAgo(a.created_at)}</span>
            </li>
          ))}
        </ul>
      ) : <p className="empty">Nothing yet. Likes, comments, tags, deals, new followers and matches for your saved searches show up here.</p>}
      {alerts.some((a) => !a.seen) && <MarkSeen />}
    </div>
  );
}
