import { createClient } from '@supabase/supabase-js';
import { openUpload } from '@/app/actions';
import { SUPABASE_KEY, SUPABASE_URL } from './supabase/config';

/** Sends one file with a ticket from our server, so the page never holds the person's sign-in. */
export async function upload(bucket: 'photos' | 'videos', file: Blob): Promise<string> {
  const ticket = await openUpload(bucket, file.type);
  if (!ticket.path || !ticket.token) throw new Error(ticket.error ?? 'refused');
  const storage = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }).storage;
  const { error } = await storage.from(bucket).uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type });
  if (error) throw error;
  return ticket.path;
}
