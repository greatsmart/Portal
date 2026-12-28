import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sendMessage } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { Icon } from '@/components/icons';
import { KeepFresh } from '@/components/live';
import { Avatar, PersonName } from '@/components/person';
import { timeAgo } from '@/lib/catalog';
import { ReportBox } from '@/components/tools';
import { getConversation, getMessages } from '@/lib/data';
import { riskIn } from '@/lib/risk';
import { requireMe } from '@/lib/guard';

export const metadata: Metadata = { title: 'Conversation' };

export default async function ConversationPage({ params }: PageProps<'/messages/[id]'>) {
  const { id } = await params;
  const person = await requireMe(`/messages/${id}`);
  const conversation = await getConversation(id);
  if (!conversation) notFound();
  const messages = await getMessages(id);
  return (
    <div className="narrow page">
      <p><Link href="/messages">All messages</Link></p>
      <div className="seller"><Avatar person={conversation.other} size="l" /><h1><Link href={`/u/${conversation.other.handle}`}><PersonName person={conversation.other} /></Link></h1></div>
      <p className="quiet">Never pay for something you haven’t seen. <Link href="/safety">Safety advice</Link></p>
      <ol className="chat">
        {messages.map((m) => {
          const about = m.listing ? { href: `/listing/${m.listing.id}`, title: m.listing.title } : m.request ? { href: `/requests/${m.request.id}`, title: m.request.title } : null;
          const mine = m.sender_id === person.id;
          const risk = mine ? null : riskIn(m.body);
          return (
            <li key={m.id} className={m.sender_id === person.id ? 'mine' : undefined}>
              <span className="sr">{m.sender_id === person.id ? 'You' : conversation.other.name}:</span>
              {about && <p className="about">About <Link href={about.href}>{about.title}</Link></p>}
              <p className="body">{m.body}</p>
              {risk && <p className="risk"><Icon name="shield" size={18} /><span>{risk} <a href="#report">Report</a></span></p>}
              <time dateTime={m.created_at}>{timeAgo(m.created_at)}</time>
            </li>
          );
        })}
      </ol>
      <ActionForm action={sendMessage} className="reply" clearWhenDone>
        <input type="hidden" name="conversation" value={id} />
        <label className="field"><span className="sr">Your message</span><textarea name="body" rows={2} maxLength={2000} required placeholder="Write a message" /></label>
        <Submit>Send message</Submit>
      </ActionForm>
      <div id="report"><ReportBox kind="profile" target={conversation.other.id} /></div>
      <div id="newest" />
      <KeepFresh conversation={id} newest={messages.at(-1)?.id ?? 0} />
    </div>
  );
}
