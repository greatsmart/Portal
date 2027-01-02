import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, isLive } from './config';

/** Is everything here that the live site can't work safely without? */
export const serverReady = () => isLive && Boolean(process.env.SUPABASE_SECRET_KEY && process.env.SUPABASE_PUBLISHABLE_KEY);
/** Full access to the database. Only for work that no member may do directly, and always with an id the server has checked. */
export const admin = () => createClient(SUPABASE_URL, process.env.SUPABASE_SECRET_KEY ?? '', { auth: { persistSession: false, autoRefreshToken: false } });
