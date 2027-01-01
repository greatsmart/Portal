import Link from 'next/link';
import type { ReactNode } from 'react';
import { UPDATED } from '@/lib/business';
import { Icon, type IconName } from './icons';

const PAGES: [string, string, IconName][] = [
  ['/privacy', 'Privacy', 'shield'], ['/terms', 'Terms', 'file'], ['/refunds', 'Refunds', 'card'], ['/cookies', 'Cookies', 'gear'], ['/business', 'Who runs Portal', 'user'],
];

/** The frame of every policy page: what it is, how fresh it is, and the way to the others. */
export const Policy = ({ title, now, children }: { title: string; now: string; children: ReactNode }) => (
  <div className="narrow page">
    <nav className="chips" aria-label="Policies">
      {PAGES.map(([href, name, icon]) => <Link key={href} href={href} aria-current={href === now ? 'page' : undefined}><Icon name={icon} size={18} />{name}</Link>)}
    </nav>
    <div className="prose">
      <h1>{title}</h1>
      <p className="quiet">Last changed {UPDATED}. This is a draft until a lawyer has reviewed it, which must happen before Portal opens.</p>
      {children}
    </div>
  </div>
);
