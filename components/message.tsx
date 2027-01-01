'use client';

import { usePathname } from 'next/navigation';
import { Icon } from './icons';
import { PhoneButtons } from './phone';
import { Sheet } from './sheet';
import { MessageBox } from './tools';
import { useViewer } from './viewer';

export const askAbout = (title: string) => `Hello, I saw “${title}” on Portal. Is it still available?`;

/** A button that opens a message to somebody, without leaving the page. People don't see it on their own things. */
export function MessageSheet({ to, listing, request, phone = false, label, hide = false, className = 'button button-small' }: {
  to: { id: string; name: string }; listing?: { id: string; title: string }; request?: { id: string }; phone?: boolean; label: string;
  /** Shows only the picture of a message. */ hide?: boolean; className?: string;
}) {
  const viewer = useViewer();
  const here = usePathname();
  if (viewer?.id === to.id) return null;
  const starter = listing && askAbout(listing.title);
  return (
    <Sheet className={className} title={`Message ${to.name}`} button={<><Icon name="comment" size={18} />{hide ? <span className="sr">{label} {to.name}</span> : label}</>}>
      <MessageBox to={to.id} name={to.name} about={listing ? 'listing' : request ? 'request' : undefined} id={(listing ?? request)?.id} signedIn={Boolean(viewer)} here={here} starter={starter} />
      {phone && <div className="phones"><PhoneButtons person={to.id} name={to.name} text={starter ?? 'Hello, I found you on Portal.'} /></div>}
    </Sheet>
  );
}
