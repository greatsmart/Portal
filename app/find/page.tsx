import type { Metadata } from 'next';
import Link from 'next/link';
import { KindIcon } from '@/components/icons';
import { AREAS, CATEGORY_KEYS } from '@/lib/catalog';
import { findPath, serviceInfo } from '@/lib/find';

export const metadata: Metadata = { title: 'Homes, cars and services by area', description: 'Every kind of thing on Portal, in every part of Port Harcourt.', alternates: { canonical: '/find' } };

export default function Find() {
  return (
    <div className="wrap page">
      <h1>Find it near you</h1>
      <p className="lead">Choose what you need, then your part of Port Harcourt.</p>
      <div className="find-all">
        {CATEGORY_KEYS.map((kind) => (
          <section key={kind} className="box">
            <h2><span className={`menu-icon art-${kind}`}><KindIcon category={kind} size={20} /></span><Link href={findPath(kind)}>{serviceInfo(kind).name}</Link></h2>
            <p className="quiet">{serviceInfo(kind).lead}</p>
            {kind !== 'online_services' && <details><summary>Choose an area</summary><ul className="links">{AREAS.map((area) => <li key={area}><Link prefetch={false} href={findPath(kind, area)}>{area}</Link></li>)}</ul></details>}
          </section>
        ))}
      </div>
    </div>
  );
}
