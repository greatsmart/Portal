import type { Metadata } from 'next';
import Link from 'next/link';
import { Avatar, PersonName } from '@/components/person';
import { timeAgo } from '@/lib/catalog';
import { myConversations } from '@/lib/data';
import { requireMe } from '@/lib/guard';

export const metadata: Metadata = { title: 'Messages' };

export default async function Messages() {
  await requireMe('/messages');
  const conversations = await myConversations();
  return (
    <div className="narrow page">
      <h1>Messages</h1>
      {conversations.length ? (
        <ul className="inbox">
          {conversations.map((c) => (
            <li key={c.id} data-unread={c.unread || undefined}>
              <Avatar person={c.other} />
              <div>
                <Link href={`/messages/${c.id}`} prefetch={false}><PersonName person={c.other} /></Link>
                {c.latest && <p>{c.latest.mine && 'You: '}{c.latest.body}</p>}
              </div>
              <span className="quiet">{timeAgo(c.last_message_at)}{c.unread && <span className="sr">, new message</span>}</span>
            </li>
          ))}
        </ul>
      ) : <p className="empty">No messages yet. Open a listing or a request and write to the person who posted it.</p>}
    </div>
  );
}
