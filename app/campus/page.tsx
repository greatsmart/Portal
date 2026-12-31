import type { Metadata } from 'next';
import Link from 'next/link';
import { ListingGrid, RequestList } from '@/components/posts';
import { CAMPUSES, isCampus, type Campus } from '@/lib/catalog';
import { findListings, findRequests } from '@/lib/data';

export const metadata: Metadata = { title: 'Campus: rooms and roommates', description: 'Student rooms, lodges and roommates near UNIPORT, RSU and IAUE.' };

export default async function CampusPage({ searchParams }: PageProps<'/campus'>) {
  const raw = (await searchParams).school;
  const school: Campus = isCampus(raw) ? raw : 'uniport';
  const campus = CAMPUSES[school];
  const [rooms, shares, looking, gadgets] = await Promise.all([
    findListings({ categories: ['homes_rent'], country: 'NG', areas: campus.areas, sort: 'low' }, 12),
    findListings({ categories: ['roommates'], areas: campus.areas }, 8),
    findRequests({ category: 'roommates', country: 'NG', areas: campus.areas }, 6),
    findListings({ categories: ['gadgets', 'gadget_repair'], country: 'NG', city: 'Port Harcourt' }, 4),
  ]);
  const areas = campus.areas.join(', ').replace(/, ([^,]*)$/, ' and $1');
  return (
    <>
      <section className="band band-campus">
        <div className="wrap">
          <h1>Find your room and your people</h1>
          <p>Rooms, lodges and flatmates close to school, with the rent split between you.</p>
          <nav className="schools" aria-label="Your school">
            {(Object.keys(CAMPUSES) as Campus[]).map((key) => <Link key={key} href={`/campus?school=${key}`} aria-current={key === school ? 'page' : undefined}>{CAMPUSES[key].name}</Link>)}
          </nav>
        </div>
      </section>
      <div className="wrap page">
        <p className="quiet">{campus.full}: {areas}.</p>
        <section className="section">
          <div className="section-head"><h2>Rooms to share</h2><Link href="/sell">Share your room</Link></div>
          {shares.items.length ? <ListingGrid items={shares.items} near /> : <p className="empty">No shared rooms here yet. Got a free bed? Post it.</p>}
        </section>
        <section className="section">
          <div className="section-head"><h2>Looking for a flatmate</h2><Link href="/requests/new">Say what you need</Link></div>
          {looking.items.length ? <RequestList items={looking.items} near /> : <p className="empty">Nobody has asked yet. Post what you are looking for.</p>}
        </section>
        <section className="section">
          <div className="section-head"><h2>Places to rent, cheapest first</h2><Link href="/browse?category=homes_rent">See all homes</Link></div>
          {rooms.items.length ? <ListingGrid items={rooms.items} near /> : <p className="empty">No places near {campus.name} yet. Check the other schools, or post a request.</p>}
        </section>
        {gadgets.items.length > 0 && (
          <section className="section">
            <div className="section-head"><h2>Laptops, phones and repairs</h2><Link href="/browse?group=gadgets">See all gadgets</Link></div>
            <ListingGrid items={gadgets.items} near />
          </section>
        )}
      </div>
    </>
  );
}
