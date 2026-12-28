import type { Metadata } from 'next';
import Link from 'next/link';
import { Pager, RequestList } from '@/components/posts';
import { CATEGORIES, CATEGORY_KEYS, isCategory } from '@/lib/catalog';
import { findRequests, me } from '@/lib/data';

export const metadata: Metadata = { title: 'Requests' };

export default async function Requests({ searchParams }: PageProps<'/requests'>) {
  const raw = await searchParams;
  const person = await me();
  const category = isCategory(raw.category) ? raw.category : undefined;
  const forMe = raw.for === 'me' && person?.trades.length ? person.trades : undefined;
  const page = Math.min(500, Math.max(1, Math.floor(Number(raw.page)) || 1));
  const { items, more } = await findRequests({ category, categories: forMe, page });
  return (
    <div className="wrap page">
      <div className="section-head">
        <h1>Requests</h1>
        <Link className="button" href="/requests/new">Post a request</Link>
      </div>
      <p className="lead">What people in Port Harcourt need right now. If you can help, send them a message.</p>
      <nav className="chips" aria-label="Filter requests">
        <Link href="/requests" aria-current={!category && !forMe ? 'page' : undefined}>All</Link>
        {Boolean(person?.trades.length) && <Link href="/requests?for=me" aria-current={forMe ? 'page' : undefined}>Matches what I do</Link>}
        {CATEGORY_KEYS.map((key) => (
          <Link key={key} href={`/requests?category=${key}`} aria-current={category === key ? 'page' : undefined}>{CATEGORIES[key].name}</Link>
        ))}
      </nav>
      {items.length ? <RequestList items={items} /> : <p className="empty">No open requests here yet.</p>}
      <Pager path="/requests" params={{ category, for: forMe ? 'me' : undefined }} page={page} more={more} />
    </div>
  );
}
