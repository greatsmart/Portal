'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

export function NavLink({ href, also = [], className, children }: { href: string; also?: string[]; className?: string; children: ReactNode }) {
  const here = usePathname();
  const current = href === '/' ? here === '/' : [href, ...also].some((path) => here === path || here.startsWith(`${path}/`));
  return <Link href={href} className={className} aria-current={current ? 'page' : undefined}>{children}</Link>;
}
