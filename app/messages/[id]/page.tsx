import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sendMessage } from '@/app/actions';
import { ActionForm, Submit } from '@/components/form';
import { Icon } from '@/components/icons';
import { KeepFresh } from '@/components/live';
import { Avatar, PersonName } from '@/components/person';
import { timeAgo } from '@/lib/catalog';
import { DealForm, DealList } from '@/components/deals';
import { Sheet } from '@/components/sheet';
import { currencyOf } from '@/lib/places';
import { ReportBox } from '@/components/tools';
import { getConversation, getListing, getMessages, myDeals } from '@/lib/data';
import { riskIn } from '@/lib/risk';
import { requireMe } from '@/lib/guard';

export const metadata: Metadata = { title: 'Conversation' };

export default async function ConversationPage({ params }: PageProps<'/messages/[id]'>) {
  const { id } = await params;
  const person = await requireMe(`/messages/${id}`);
  const conversation = await getConversation(id);
  if (!conversation) notFound();
  const [messages, deals] = await Promise.all([getMessages(id), myDeals(conversation.other.id)]);
  const both = new Set(messages.map((m) => m.sender_id)).size > 1;
  const asked = messages.findLast((m) => m.listing)?.listing;
  const listing = both && asked ? await getListing(asked.id) : null;
  const open = deals.filter((d) => d.status === 'proposed' || d.status === 'agreed');
  return (
    <div className="narrow page">
      <p><Link href="/messages">All messages</Link></p>
      <div className="seller"><Avatar person={conversation.other} size="l" /><h1><Link href={`/u/${conversation.other.handle}`}><PersonName person={conversation.other} /></Link></h1></div>
      <p className="quiet">Never pay for something you haven’t seen. <Link href="/safety">Safety advice</Link></p>
      {both && (
        <div className="deal-bar">
          <Sheet className="button button-quiet button-small" title="Record a deal" button={<><Icon name="check" size={18} />Record a deal</>}>
            <DealForm other={conversation.other} listing={listing} sell={listing ? listing.seller_id === person.id : person.trades.length > 0} currency={currencyOf(person.country)} />
          </Sheet>
          <p className="quiet">Agreed something? A record protects you both, and lets you review each other.</p>
        </div>
      )}
      {open.length > 0 && <DealList deals={open} me={person.id} />}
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
      <ActionForm action={sendMessage} className="reply" clearWhenDone draft={`chat-${id}`}>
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
