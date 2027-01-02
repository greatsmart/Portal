import type { MetadataRoute } from 'next';
import { PUBLIC_PAGES } from '@/lib/public-pages';
import { siteUrl } from '@/lib/site';
import { isLive } from '@/lib/supabase/config';

export default function robots(): MetadataRoute.Robots {
  const sitemap = `${siteUrl()}/sitemap.xml`;
  // The preview is full of made-up people, so search engines see only the pages that are true.
  // Private pages say "don't list me" in their own answer (next.config.ts). Naming them here would only point people to them.
  return isLive
    ? { sitemap, rules: { userAgent: '*', allow: '/', disallow: ['/api/'] } }
    : { sitemap, rules: { userAgent: '*', allow: ['/_next/', ...PUBLIC_PAGES], disallow: '/' } };
}
