import type { MetadataRoute } from 'next';
import { isLive } from '@/lib/supabase/config';

export default function robots(): MetadataRoute.Robots {
  return isLive
    ? { rules: { userAgent: '*', disallow: ['/account', '/messages', '/deals', '/api', '/navon', '/team', '/auth'] } }
    : { rules: { userAgent: '*', disallow: '/' } };
}
