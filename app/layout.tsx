import type { Metadata, Viewport } from 'next';
import { DM_Sans, Syne } from 'next/font/google';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import { Icon } from '@/components/icons';
import { Loader } from '@/components/loader';
import { Mark } from '@/components/logo';
import { ConsentProvider, CookieChoices } from '@/components/consent';
import { ExploreMenu, YouMenu } from '@/components/menu';
import { NavLink } from '@/components/nav';
import { Avatar } from '@/components/person';
import { Quick } from '@/components/quick';
import { Notices, Offline, ViewerProvider } from '@/components/viewer';
import { CheckIn } from '@/components/visit';
import { Win } from '@/components/form';
import { signOut } from '@/app/actions';
import { myChoice } from '@/lib/consent';
import { LOOK, readLook } from '@/lib/look';
import { navonOn } from '@/lib/navon';
import { countingOn } from '@/lib/posthog';
import { me, myConversations, unseenAlerts } from '@/lib/data';
import { isLive } from '@/lib/supabase/config';
import { myAccount } from '@/lib/supabase/server';
import './globals.css';

const body = DM_Sans({ subsets: ['latin', 'latin-ext'], variable: '--font-body', display: 'swap' });
const display = Syne({ subsets: ['latin', 'latin-ext'], variable: '--font-display', display: 'swap' });

const description = 'Find homes, rooms, cars, gadgets, tutors and good work in your city or online. Watch reels, compare sellers and message the owner directly.';
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = process.env.NEXT_PUBLIC_SITE_URL || (vercelHost ? `https://${vercelHost}` : 'http://localhost:3000');
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: 'Portal: homes, cars, gadgets, tutors and services near you', template: '%s | Portal' },
  description,
  openGraph: { siteName: 'Portal', type: 'website', description },
  robots: isLive ? undefined : { index: false },
};
export const viewport: Viewport = { themeColor: '#0d1b2a', viewportFit: 'cover' };

const Badge = ({ n }: { n: number }) => (n > 0 ? <span className="count">{n > 99 ? '99+' : n}<span className="sr"> new</span></span> : null);

export default async function Layout({ children }: { children: React.ReactNode }) {
  await connection(); // Every page carries its own security code, so none can be built ahead of time.
  const [person, conversations, alerts, account, choice, store] = await Promise.all([me(), myConversations(), unseenAlerts(), myAccount(), myChoice(), cookies()]);
  const look = readLook(store.get(LOOK)?.value);
  const navon = navonOn();
  const unread = conversations.filter((c) => c.unread).length;
  const viewer = person && { id: person.id, handle: person.handle, name: person.name, is_checked: person.is_checked, avatar: person.avatar };
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`} data-theme={look.theme} data-text={look.text} suppressHydrationWarning>
      <body>
        <Loader />
        <ViewerProvider person={viewer}>
        <ConsentProvider start={choice} on={countingOn() || isLive}>
          <a className="skip" href="#main">Skip to the page</a>
          {!isLive && (
            <aside className="preview-bar" aria-label="About this preview">This is a preview. You are looking around as Ada, and everyone here is made up. <Link href="/ready">Would you use Portal?</Link></aside>
          )}
          {account?.closed && <aside className="preview-bar" aria-label="Your account">The Portal team has closed this account, so you can’t post or write. You can still <Link href="/account/delete">delete it</Link>.</aside>}
          <Offline />
          <header className="top">
            <div className="wrap">
              <Link className="logo" href="/">
                <Mark />
                <span>Portal</span>
              </Link>
              <nav className="top-links" aria-label="Main">
                <NavLink href="/"><Icon name="home" size={19} />Home</NavLink>
                <ExploreMenu navon={navon} />
                <NavLink href="/reels"><Icon name="reels" size={19} />Reels</NavLink>
              </nav>
              <div className="top-tools">
                <Quick navon={navon} member={Boolean(person)} />
                {person ? (
                  <>
                    <NavLink className="tool" href="/activity"><Icon name="bell" /><span className="sr">Activity</span><Badge n={alerts} /></NavLink>
                    <NavLink className="tool" href="/messages"><Icon name="chat" /><span className="sr">Messages</span><Badge n={unread} /></NavLink>
                    <span className="tool-wide"><YouMenu person={viewer!} signOut={isLive && <form action={signOut}><button className="you-out"><span className="menu-icon"><Icon name="door" size={20} /></span>Sign out</button></form>} /></span>
                  </>
                ) : <Link className="button button-ghost button-small" href="/sign-in">Sign in</Link>}
                <Link className="button button-small button-win tool-wide" href="/post"><Win win="Get seen">Post</Win></Link>
              </div>
            </div>
          </header>
          <main id="main" tabIndex={-1}>{children}</main>
          <footer className="foot">
            <div className="wrap">
              <div>
                <p className="logo"><Mark />Portal</p>
                <p>Made in Port Harcourt, for everywhere. Buyers and sellers deal with each other directly, and Portal never asks you for payment.</p>
              </div>
              <nav aria-label="More" className="foot-groups">
                <details>
                  <summary>Explore</summary>
                  <ul>
                    <li><Link href="/find">Homes, cars and services by area</Link></li>
                    <li><Link href="/browse?remote=1">Online from anywhere</Link></li>
                    <li><Link href="/makers">From the makers</Link></li>
                    {navon && <li><Link href="/navon">Ask Navon</Link></li>}
                    <li><Link href="/plans">Plans</Link></li>
                  </ul>
                </details>
                <details>
                  <summary>Help</summary>
                  <ul>
                    <li><Link href="/safety">Stay safe</Link></li>
                    <li><Link href="/refunds">Refund policy</Link></li>
                    <li><Link href="/business">Who runs Portal</Link></li>
                    <li><Link href="/account/look">Dark mode and text size</Link></li>
                    <li><Link href="/ready">Would you use Portal?</Link></li>
                  </ul>
                </details>
                <details>
                  <summary>Your data</summary>
                  <ul>
                    <li><Link href="/privacy">Privacy policy</Link></li>
                    <li><Link href="/terms">Terms of service</Link></li>
                    <li><Link href="/cookies">Cookie policy</Link></li>
                    <li><CookieChoices /></li>
                    <li><Link href="/account/delete">Delete my account</Link></li>
                    {!isLive && <li><Link href="/photo-credits">Photo credits</Link></li>}
                  </ul>
                </details>
              </nav>
            </div>
          </footer>
          <nav className="tabbar" aria-label="Quick links">
            <NavLink href="/"><Icon name="home" /><span>Home</span></NavLink>
            <NavLink href="/browse" also={['/listing', '/campus', '/requests', '/find']}><Icon name="search" /><span>Explore</span></NavLink>
            <Link className="tabbar-post" href="/post"><span><Icon name="plus" size={26} /></span><span className="sr">Post</span></Link>
            <NavLink href="/reels" also={['/live']}><Icon name="reels" /><span>Reels</span></NavLink>
            {person ? <NavLink href="/account" also={['/saved', '/deals']}><Avatar person={person} size="s" /><span>You</span></NavLink>
              : <NavLink href="/sign-in" also={['/join']}><Icon name="user" /><span>Sign in</span></NavLink>}
          </nav>
          <Notices />
          {person && <CheckIn />}
        </ConsentProvider>
        </ViewerProvider>
      </body>
    </html>
  );
}
