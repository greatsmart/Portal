import Link from 'next/link';
import { Icon, KindIcon } from './icons';

const PLACES = [
  ['/browse?group=homes', 'homes_rent', 'Homes'], ['/browse?group=cars', 'car_hire', 'Cars'], ['/browse?group=gadgets', 'gadgets', 'Gadgets'],
  ['/browse?group=services', 'home_repair', 'Services'], ['/campus', 'roommates', 'Campus'],
] as const;

/** The quickest way in: type it, or tap a kind. */
export const Find = () => (
  <div className="find">
    <form className="searchbar" action="/browse" role="search">
      <Icon name="search" />
      <input name="q" type="search" placeholder="What do you need?" aria-label="Search" />
      <button className="button">Search</button>
    </form>
    <nav aria-label="Main kinds">
      {PLACES.map(([href, kind, name]) => <Link key={href} href={href}><span className={`kind-icon art-${kind}`}><KindIcon category={kind} /></span>{name}</Link>)}
    </nav>
  </div>
);
