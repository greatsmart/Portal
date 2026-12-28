export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

/** Without a database the site is a preview: sample listings, and nothing can be posted. */
export const isLive = Boolean(SUPABASE_URL && SUPABASE_KEY);

export const photoUrl = (path: string) =>
  `${SUPABASE_URL}/storage/v1/object/public/photos/${path.split('/').map(encodeURIComponent).join('/')}`;
