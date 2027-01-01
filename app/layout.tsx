import type { Metadata, Viewport } from 'next';
import { DM_Sans } from 'next/font/google';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import { Icon } from '@/components/icons';
import { Loader } from '@/components/loader';
import { Mark } from '@/components/logo';
import { ConsentProvider, CookieChoices } from '@/components/consent';
import { YouMenu } from '@/components/menu';
import { NavLink } from '@/components/nav';
import { NavonPanel } from '@/components/navon-panel';
import { Avatar } from '@/components/person';
import { PostButton } from '@/components/post-choices';
import { PreviewBar } from '@/components/preview-bar';
import { Quick } from '@/components/quick';
import { Side } from '@/components/side';
import { PlacePill, SearchBar } from '@/components/topbar';
import { Notices, Offline, ViewerProvider } from '@/components/viewer';
import { CheckIn } from '@/components/visit';
import { signOut } from '@/app/actions';
import { myChoice } from '@/lib/consent';
import { LOOK, PREVIEW, readLook } from '@/lib/look';
import { myPlace } from '@/lib/my-place';
import { navonOn } from '@/lib/navon';
import { trainingOn } from '@/lib/navon-training';
import { placeOf } from '@/lib/places';
import { countingOn } from '@/lib/posthog';
import { me, myConversations, savedCount, unseenAlerts } from '@/lib/data';
import { isLive } from '@/lib/supabase/config';
import { myAccount } from '@/lib/supabase/server';
import './globals.css';

const body = DM_Sans({ subsets: ['latin', 'latin-ext'], variable: '--font-body', display: 'swap' });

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
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#101b30' }], viewportFit: 'cover' };

const Badge = ({ n }: { n: number }) => (n > 0 ? <span className="count">{n > 99 ? '99+' : n}<span className="sr"> new</span></span> : null);

export default async function Layout({ children }: { children: React.ReactNode }) {
  await connection(); // Every page carries its own security code, so none can be built ahead of time.
  const [person, conversations, alerts, account, choice, store, place, saved] = await Promise.all([me(), myConversations(), unseenAlerts(), myAccount(), myChoice(), cookies(), myPlace(), savedCount()]);
  const look = readLook(store.get(LOOK)?.value);
  const navon = navonOn();
  const unread = conversations.filter((c) => c.unread).length;
  const viewer = person && { id: person.id, handle: person.handle, name: person.name, is_checked: person.is_checked, avatar: person.avatar };
  return (
    <html lang="en" className={body.variable} data-theme={look.theme} data-text={look.text} suppressHydrationWarning>
      <body>
        <Loader />
        <ViewerProvider person={viewer}>
        <ConsentProvider start={choice} on={countingOn() || isLive}>
          <a className="skip" href="#main">Skip to the page</a>
          {!isLive && store.get(PREVIEW)?.value !== 'closed' && <PreviewBar />}
          {account?.closed && <aside className="preview-bar" aria-label="Your account"><p>The Portal team has closed this account, so you can’t post or write. You can still <Link href="/account/delete">delete it</Link>.</p></aside>}
          <Offline />
          <header className="top">
            <div className="wrap">
              <Link className="logo" href="/">
                <Mark />
                <span>Portal</span>
              </Link>
              <PlacePill place={place} />
              <SearchBar navon={navon} place={place} />
              <div className="top-tools">
                <PostButton className="button button-small top-post"><Icon name="plus" size={18} />Post</PostButton>
                {person ? (
                  <>
                    <NavLink className="tool" href="/activity"><Icon name="bell" /><span className="sr">Activity</span><Badge n={alerts} /></NavLink>
                    <NavLink className="tool" href="/messages"><Icon name="comment" /><span className="sr">Messages</span><Badge n={unread} /></NavLink>
                    <span className="tool-wide"><YouMenu person={viewer!} signOut={isLive && <form action={signOut}><button className="you-out"><span className="menu-icon"><Icon name="door" size={20} /></span>Sign out</button></form>} /></span>
                  </>
                ) : <Link className="button button-quiet button-small" href="/sign-in">Sign in</Link>}
              </div>
            </div>
          </header>
          <div className="shell">
            <Side person={viewer} place={person ? person.city || placeOf(person) : ''} saved={saved} unread={unread} />
            <main id="main" tabIndex={-1}>{children}</main>
          </div>
          <Quick navon={navon} member={Boolean(person)} />
          {navon && <NavonPanel member={Boolean(person)} training={trainingOn()} />}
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
                  <summary>Help and safety</summary>
                  <ul>
                    <li><Link href="/safety">Stay safe</Link></li>
                    <li><Link href="/refunds">Refund policy</Link></li>
                    <li><Link href="/business">Who runs Portal</Link></li>
                    <li><Link href="/account/look">Dark mode and text size</Link></li>
                    <li><Link href="/ready">Would you use Portal?</Link></li>
                  </ul>
                </details>
                <details>
                  <summary>Legal and your data</summary>
                  <ul>
                    <li><Link href="/privacy">Privacy policy</Link></li>
                    <li><Link href="/terms">Terms of service</Link></li>
                    <li><Link href="/cookies">Cookie policy</Link></li>
                    <li><CookieChoices /></li>
                    <li><Link href="/account/delete">Delete my account</Link></li>
                    {!isLive && <li>This is a preview. Everyone here is made up.</li>}
                    {!isLive && <li><Link href="/photo-credits">Photo credits</Link></li>}
                  </ul>
                </details>
              </nav>
            </div>
          </footer>
          <nav className="tabbar" aria-label="Quick links">
            <NavLink href="/"><Icon name="home" /><span>Home</span></NavLink>
            <NavLink href="/browse" also={['/listing', '/campus', '/requests', '/find']}><Icon name="search" /><span>Explore</span></NavLink>
            <PostButton className="tabbar-post"><span><Icon name="plus" size={26} /></span><span className="sr">Post</span></PostButton>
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
