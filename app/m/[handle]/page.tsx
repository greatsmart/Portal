import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MenuOrder } from '@/components/menu-order';
import { Visit } from '@/components/visit';
import { getMenu, getProfile } from '@/lib/data';

async function find(handle: string) {
  const person = await getProfile(handle);
  const found = person && !person.closed ? await getMenu(person.id) : null;
  return found?.menu.is_open ? { person: person!, ...found } : null;
}
export async function generateMetadata({ params }: PageProps<'/m/[handle]'>): Promise<Metadata> {
  const found = await find((await params).handle);
  return found ? { title: `${found.menu.title}: menu`, description: found.menu.note || undefined } : {};
}

export default async function MenuPage({ params }: PageProps<'/m/[handle]'>) {
  const found = await find((await params).handle);
  if (!found) notFound();
  const { person, menu, items } = found;
  return (
    <div className="column page menu">
      <Visit seller={person.id} />
      <h1>{menu.title}</h1>
      {menu.note && <p className="lead">{menu.note}</p>}
      {items.length ? <MenuOrder menu={menu} items={items} /> : <p className="empty">Nothing on the menu yet.</p>}
      <p className="quiet"><Link href={`/u/${person.handle}`}>More from {person.name} on Portal</Link></p>
    </div>
  );
}
