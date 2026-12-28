import Link from 'next/link';
import { CategorySelect } from '@/components/fields';
import { ListingGrid, RequestList } from '@/components/posts';
import { CATEGORIES, CATEGORY_KEYS } from '@/lib/catalog';
import { findListings, findRequests } from '@/lib/data';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: PageProps<'/'>) {
  const { left } = await searchParams;
  const [listings, requests] = await Promise.all([findListings({}, 8), findRequests({}, 4)]);
  return (
    <>
      <section className="street">
        <div className="boards">
          <div className="board board-find">
            <h1>Find it in Port Harcourt</h1>
            <p>Homes, land, cars for hire, and people who fix all three.</p>
            <form action="/browse" className="finder" role="search">
              <label className="sr" htmlFor="find-category">Kind</label>
              <CategorySelect any="Everything" id="find-category" />
              <label className="sr" htmlFor="find-q">Search words</label>
              <input id="find-q" name="q" type="search" placeholder="Try “flat” or “AC repair”" />
              <button className="button button-sun">Search</button>
            </form>
          </div>
          <div className="board board-offer">
            <h2>Put up your sign</h2>
            <p>Post what you sell, rent or fix. It is free, and your profile is a page you can share anywhere.</p>
            <Link className="button button-ink" href="/sell">Post a listing</Link>
          </div>
        </div>
        <div className="kerb" />
      </section>

      {left && <p className="wrap notice notice-good">Your account and everything you posted have been deleted.</p>}

      <nav className="wrap kinds" aria-label="Categories">
        {CATEGORY_KEYS.map((key) => (
          <Link key={key} className={`sign-${key}`} href={`/browse?category=${key}`}>{CATEGORIES[key].name}</Link>
        ))}
      </nav>

      <section className="wrap section">
        <div className="section-head"><h2>New listings</h2><Link href="/browse">See all listings</Link></div>
        {listings.items.length
          ? <ListingGrid items={listings.items} />
          : <p className="empty">No listings yet. <Link href="/sell">Post the first one.</Link></p>}
      </section>

      <section className="asks">
        <div className="wrap section">
          <div className="section-head"><h2>People are looking for</h2><Link href="/requests">See all requests</Link></div>
          {requests.items.length ? <RequestList items={requests.items} /> : <p className="empty">No open requests right now.</p>}
          <div className="ask-row">
            <p>Can’t find what you need? Say what you want and let sellers come to you.</p>
            <Link className="button" href="/requests/new">Post a request</Link>
          </div>
        </div>
      </section>

      <section className="wrap section safe">
        <h2>Before you pay anyone</h2>
        <ul>
          <li>See the house, land or car yourself. Photos are not proof.</li>
          <li>For property, have a lawyer check the ownership papers first.</li>
          <li>Look for the Checked badge, and read the reviews.</li>
        </ul>
        <Link href="/safety">Read all the safety advice</Link>
      </section>
    </>
  );
}
