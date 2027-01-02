import { finishUpload, openUpload } from '@/app/actions';
import { SUPABASE_URL } from './supabase/config';

/** Sends one file with a one-time ticket, then asks our server to look inside it. Nothing shows on the site before that. */
export async function upload(bucket: 'photos' | 'videos' | 'identity' | 'papers', file: Blob, listing?: string): Promise<string> {
  const ticket = await openUpload(bucket, file.type);
  if (!ticket.path || !ticket.token) throw new Error(ticket.error ?? 'refused');
  const sent = await fetch(`${SUPABASE_URL}/storage/v1/object/upload/sign/incoming/${ticket.path}?token=${encodeURIComponent(ticket.token)}`, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
  if (!sent.ok) throw new Error('not sent');
  const { path, error } = await finishUpload(bucket, ticket.path, listing);
  if (!path) throw new Error(error ?? 'refused');
  return path;
}
