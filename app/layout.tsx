import type { Metadata, Viewport } from 'next';
import { DM_Sans, Syne } from 'next/font/google';
import Link from 'next/link';
import { connection } from 'next/server';
import { Icon } from '@/components/icons';
import { NavLink } from '@/components/nav';
import { Avatar } from '@/components/person';
import { Notices, ViewerProvider } from '@/components/viewer';
import { navonOn } from '@/lib/navon';
import { me, myConversations, unseenAlerts } from '@/lib/data';
import { isLive } from '@/lib/supabase/config';
import { myAccount } from '@/lib/supabase/server';
import './globals.css';

const body = DM_Sans({ subsets: ['latin', 'latin-ext'], variable: '--font-body', display: 'swap' });
const display = Syne({ subsets: ['latin', 'latin-ext'], variable: '--font-display', display: 'swap' });

const description = 'Swipe through homes, rooms, cars, gadgets and good work in Port Harcourt. Watch reels, find a flatmate and message the owner directly.';
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = process.env.NEXT_PUBLIC_SITE_URL || (vercelHost ? `https://${vercelHost}` : 'http://localhost:3000');
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: 'Portal: homes, cars, gadgets and repairs in Port Harcourt', template: '%s | Portal' },
  description,
  openGraph: { siteName: 'Portal', type: 'website', locale: 'en_NG', description },
  robots: isLive ? undefined : { index: false },
};
export const viewport: Viewport = { themeColor: '#0d1b2a' };

const Badge = ({ n }: { n: number }) => (n > 0 ? <span className="count">{n > 99 ? '99+' : n}<span className="sr"> new</span></span> : null);

export default async function Layout({ children }: { children: React.ReactNode }) {
  await connection(); // Every page carries its own security code, so none can be built ahead of time.
  const [person, conversations, alerts, account] = await Promise.all([me(), myConversations(), unseenAlerts(), myAccount()]);
  const unread = conversations.filter((c) => c.unread).length;
  const viewer = person && { id: person.id, handle: person.handle, name: person.name, is_checked: person.is_checked, avatar: person.avatar };
  return (
    <html lang="en-NG" className={`${body.variable} ${display.variable}`}>
      <body>
        <ViewerProvider person={viewer}>
          <a className="skip" href="#main">Skip to the page</a>
          {!isLive && (
            <p className="preview-bar">This is a preview. You are looking around as Ada, and everyone here is made up. Nothing you do is saved.</p>
          )}
          {account?.closed && <p className="preview-bar">The Portal team has closed this account, so you can’t post or write. You can still delete it from your profile page.</p>}
          <header className="top">
            <div className="wrap">
              <Link className="logo" href="/">
                <svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true"><rect width="36" height="36" rx="10" fill="#1a63dc" /><path d="M10 29V16a8 8 0 0 1 16 0v13" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" /><circle cx="18" cy="20" r="3" fill="#fff" /></svg>
                Portal
              </Link>
              <nav className="top-links" aria-label="Main">
                <NavLink href="/">Home</NavLink>
                <NavLink href="/reels">Reels</NavLink>
                <NavLink href="/live">Live</NavLink>
                <NavLink href="/campus">Campus</NavLink>
                <NavLink href="/browse" also={['/listing']}>Explore</NavLink>
                <NavLink href="/requests">Requests</NavLink>
              </nav>
              <div className="top-tools">
                <NavLink className="tool tool-phone" href="/browse"><Icon name="search" /><span className="sr">Explore</span></NavLink>
                {navonOn() && <NavLink className="tool tool-navon" href="/navon"><Icon name="spark" /><span>Ask Navon</span></NavLink>}
                {person ? (
                  <>
                    <NavLink className="tool tool-wide" href="/activity"><Icon name="bell" /><span className="sr">Activity</span><Badge n={alerts} /></NavLink>
                    <NavLink className="tool" href="/messages"><Icon name="chat" /><span className="sr">Messages</span><Badge n={unread} /></NavLink>
                    <NavLink className="tool-me tool-wide" href="/account"><Avatar person={person} size="s" /><span className="sr">Your account</span></NavLink>
                  </>
                ) : <Link className="button button-ghost button-small" href="/sign-in">Sign in</Link>}
                <Link className="button button-small tool-wide" href="/post">Post</Link>
              </div>
            </div>
          </header>
          <main id="main">{children}</main>
          <footer className="foot">
            <div className="wrap">
              <p className="logo">Portal</p>
              <p>Made for Port Harcourt. Buyers and sellers deal with each other directly, and Portal never asks you for payment.</p>
              <nav aria-label="More">
                {navonOn() && <Link href="/navon">Ask Navon</Link>}
                <Link href="/safety">Stay safe</Link>
                <Link href="/terms">Rules</Link>
                <Link href="/privacy">Your data</Link>
                {!isLive && <Link href="/photo-credits">Photo credits</Link>}
              </nav>
            </div>
          </footer>
          <nav className="tabbar" aria-label="Quick links">
            <NavLink href="/"><Icon name="home" /><span>Home</span></NavLink>
            <NavLink href="/reels"><Icon name="reels" /><span>Reels</span></NavLink>
            <Link className="tabbar-post" href="/post"><span><Icon name="plus" size={26} /></span><span className="sr">Post</span></Link>
            {person ? (
              <>
                <NavLink href="/activity"><Icon name="bell" /><span>Activity</span><Badge n={alerts} /></NavLink>
                <NavLink href="/account"><Avatar person={person} size="s" /><span>You</span></NavLink>
              </>
            ) : (
              <>
                <NavLink href="/requests"><Icon name="ask" /><span>Requests</span></NavLink>
                <NavLink href="/sign-in" also={['/join']}><Icon name="user" /><span>Sign in</span></NavLink>
              </>
            )}
          </nav>
          <Notices />
        </ViewerProvider>
      </body>
    </html>
  );
}
