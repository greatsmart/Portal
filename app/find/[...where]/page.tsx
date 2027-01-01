import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { KindIcon } from '@/components/icons';
import { ListingGrid, RequestList } from '@/components/posts';
import { Win } from '@/components/form';
import { AREAS, CATEGORIES, CATEGORY_KEYS, type Category } from '@/lib/catalog';
import { findListings, findRequests } from '@/lib/data';
import { findPath, readFind, serviceInfo } from '@/lib/find';
import { siteUrl } from '@/lib/site';
import { isLive } from '@/lib/supabase/config';

const offers = cache((kind: Category, area?: string) => findListings({ categories: [kind], country: 'NG', city: 'Port Harcourt', area }, 12));

export async function generateMetadata({ params }: PageProps<'/find/[...where]'>): Promise<Metadata> {
  const found = readFind((await params).where);
  if (!found) return {};
  const { name, lead } = serviceInfo(found.kind);
  const title = `${name} in ${found.area ? `${found.area}, ` : ''}Port Harcourt`;
  // A page with nothing on offer is no use in a search result, so it stays out until someone posts.
  const index = isLive && (await offers(found.kind, found.area)).items.length > 0;
  return { title, description: `${lead} Message them directly, free. What to ask before you pay.`, alternates: { canonical: findPath(found.kind, found.area) }, robots: { index, follow: true } };
}

export default async function FindPage({ params }: PageProps<'/find/[...where]'>) {
  const found = readFind((await params).where);
  if (!found) notFound();
  const { kind, area } = found;
  const { name, lead, ask } = serviceInfo(kind);
  const [listings, wanted] = await Promise.all([offers(kind, area), findRequests({ category: kind, country: 'NG' }, 3)]);
  const online = kind === 'online_services';
  const place = area ? `${area}, Port Harcourt` : 'Port Harcourt';
  const trail = [['Find', '/find'], [name, findPath(kind)], ...(area ? [[area, findPath(kind, area)]] : [])];
  const data = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: trail.map(([label, path], i) => ({ '@type': 'ListItem', position: i + 1, name: label, item: `${siteUrl()}${path}` })) };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
      <section className="band">
        <div className="wrap find-top">
          <span className={`kind-icon art-${kind}`}><KindIcon category={kind} /></span>
          <div>
            <nav className="trail" aria-label="You are here"><Link href="/find">Find</Link>{area && <Link href={findPath(kind)}>{name}</Link>}</nav>
            <h1>{name} in {place}</h1>
            <p>{lead}</p>
            <p className="hero-do">
              <Link className="button button-lime button-win" href="/requests/new"><Win win="Let them come to me">Say what you need</Win></Link>
              <Link className="button button-ghost" href="/sell">Offer yours, free</Link>
            </p>
          </div>
        </div>
      </section>
      <div className="wrap page">
        <section>
          <div className="section-head"><h2>On offer {online ? 'now' : `in ${area ?? 'Port Harcourt'} now`}</h2><Link href={`/browse?category=${kind}&country=NG&city=Port+Harcourt${area ? `&area=${encodeURIComponent(area)}` : ''}`}>Search with filters</Link></div>
          {listings.items.length ? <ListingGrid items={listings.items} near /> : (
            <div className="empty"><p>Nobody has posted {area ? `in ${area}` : 'here'} yet. Say what you need and sellers can message you.</p><Link className="button" href="/requests/new">Post a request</Link></div>
          )}
        </section>
        <section className="section">
          <h2>Ask before you pay</h2>
          <ul className="asks">{ask.map((line) => <li key={line}>{line}</li>)}</ul>
          <p>{CATEGORIES[kind].advice} <Link href="/safety">More safety advice</Link></p>
        </section>
        {wanted.items.length > 0 && <section className="section"><h2>People looking for this</h2><RequestList items={wanted.items} near /></section>}
        {!online && (
          <details className="fold" open={!area}><summary>{name} in other parts of Port Harcourt</summary>
            <ul className="links">{AREAS.filter((a) => a !== area).map((a) => <li key={a}><Link prefetch={false} href={findPath(kind, a)}>{a}</Link></li>)}</ul></details>
        )}
        <details className="fold"><summary>Other things {area ? `in ${area}` : 'in Port Harcourt'}</summary>
          <ul className="links">{CATEGORY_KEYS.filter((k) => k !== kind).map((k) => <li key={k}><Link prefetch={false} href={findPath(k, k === 'online_services' ? undefined : area)}>{serviceInfo(k).name}</Link></li>)}</ul></details>
      </div>
    </>
  );
}
