import type { MetadataRoute } from 'next';
import { PUBLIC_PAGES } from '@/lib/public-pages';
import { siteUrl } from '@/lib/site';
import { isLive } from '@/lib/supabase/config';

export default function robots(): MetadataRoute.Robots {
  const sitemap = `${siteUrl()}/sitemap.xml`;
  // The preview is full of made-up people, so search engines see only the pages that are true.
  return isLive
    ? { sitemap, rules: { userAgent: '*', allow: '/', disallow: ['/account', '/messages', '/deals', '/saved', '/activity', '/api/', '/navon', '/team', '/auth', '/stop-emails'] } }
    : { sitemap, rules: { userAgent: '*', allow: ['/_next/', ...PUBLIC_PAGES], disallow: '/' } };
}
