import type { MetadataRoute } from 'next';
import { createClient } from '@supabase/supabase-js';
import { isCategory } from '@/lib/catalog';
import { findPath, hasArea } from '@/lib/find';
import { PUBLIC_PAGES } from '@/lib/public-pages';
import { siteUrl } from '@/lib/site';
import { SUPABASE_URL, isLive } from '@/lib/supabase/config';
import { SUPABASE_KEY } from '@/lib/supabase/key';

export const dynamic = 'force-dynamic';

/** Every page worth finding. A service or area is listed only when somebody has posted there. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = siteUrl();
  const fixed = PUBLIC_PAGES.map((path) => ({ url: `${site}${path}` }));
  if (!isLive) return fixed;
  const db = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  const { data } = await db.from('listings').select('id, category, area, city, created_at').eq('status', 'active').order('created_at', { ascending: false }).limit(5000);
  const places = new Set<string>(['/', '/browse', '/reels', '/campus', '/requests', '/find', '/makers']);
  for (const l of data ?? []) {
    if (!isCategory(l.category) || l.city !== 'Port Harcourt') continue;
    places.add(findPath(l.category));
    if (hasArea(l.area) && l.category !== 'online_services') places.add(findPath(l.category, l.area));
  }
  return [...[...places].map((path) => ({ url: `${site}${path}` })), ...fixed, ...(data ?? []).map((l) => ({ url: `${site}/listing/${l.id}`, lastModified: l.created_at as string }))];
}
