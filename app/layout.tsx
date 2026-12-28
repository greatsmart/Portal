import type { Metadata, Viewport } from 'next';
import { Atkinson_Hyperlegible_Next, Bowlby_One } from 'next/font/google';
import Link from 'next/link';
import { me, myConversations } from '@/lib/data';
import { isLive } from '@/lib/supabase/config';
import './globals.css';

const body = Atkinson_Hyperlegible_Next({ subsets: ['latin', 'latin-ext'], variable: '--font-body', display: 'swap' });
const painted = Bowlby_One({ weight: '400', subsets: ['latin'], variable: '--font-sign', display: 'swap' });

const description = 'Homes, land, cars and the people who fix them, all in Port Harcourt. Search, post what you need, or put up your own listing.';
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = process.env.NEXT_PUBLIC_SITE_URL || (vercelHost ? `https://${vercelHost}` : 'http://localhost:3000');
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: 'Portal: homes, cars and repairs in Port Harcourt', template: '%s | Portal' },
  description,
  openGraph: { siteName: 'Portal', type: 'website', locale: 'en_NG', description },
  robots: isLive ? undefined : { index: false },
};
export const viewport: Viewport = { themeColor: '#1746a2' };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const person = await me();
  const unread = person ? (await myConversations()).filter((c) => c.unread).length : 0;
  return (
    <html lang="en-NG" className={`${body.variable} ${painted.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to the page</a>
        {!isLive && (
          <p className="preview-bar">Preview: the people and listings here are made up, and sign-up opens at launch.</p>
        )}
        <header className="top">
          <Link className="logo" href="/">Portal</Link>
          <nav aria-label="Main">
            <Link href="/browse">Browse</Link>
            <Link href="/requests">Requests</Link>
            {person ? (
              <>
                <Link href="/messages">Messages{unread > 0 && <span className="count">{unread}<span className="sr"> unread</span></span>}</Link>
                <Link href="/account">Account</Link>
              </>
            ) : <Link href="/sign-in">Sign in</Link>}
          </nav>
          <Link className="button button-post" href="/sell">Post a listing</Link>
        </header>
        <main id="main">{children}</main>
        <footer className="foot">
          <div className="kerb" />
          <div className="wrap">
            <p className="logo">Portal</p>
            <p>Made for Port Harcourt. Buyers and sellers deal with each other directly, and Portal never asks you for payment.</p>
            <nav aria-label="More">
              <Link href="/safety">Stay safe</Link>
              <Link href="/terms">Rules</Link>
              <Link href="/privacy">Your data</Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
