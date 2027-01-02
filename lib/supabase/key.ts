/** Opens the door to the database. It stays on the server, so a browser can't talk to the database without the site. */
export const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY ?? '';
