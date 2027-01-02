import 'server-only';
import sharp from 'sharp';
import { isVideo, kindOf } from './files-inside';
import { admin } from './supabase/admin';
import { clearDetails } from './video';

export type Bucket = 'photos' | 'videos' | 'identity' | 'papers';

/**
 * Looks inside a file that has arrived in the private waiting room. Photos are drawn again from their pixels, so nothing
 * hidden in the old file comes along. Videos must be a whole MP4 or MOV. Anything else is thrown away.
 */
export async function admit(me: string, bucket: Bucket, path: string, folder = me): Promise<string | null> {
  const { storage } = admin();
  const { data } = await storage.from('incoming').download(path);
  await storage.from('incoming').remove([path]);
  if (!data) return null;
  let bytes: Uint8Array = new Uint8Array(await data.arrayBuffer());
  const secret = bucket === 'identity' || bucket === 'papers';
  let type: string, ending: string;
  if (bucket === 'videos') {
    if (!isVideo(bytes) || !clearDetails(bytes)) return null;
    [type, ending] = String.fromCharCode(...bytes.subarray(8, 12)) === 'qt  ' ? ['video/quicktime', 'mov'] : ['video/mp4', 'mp4'];
  } else {
    if (!['jpg', 'png', 'webp'].includes(kindOf(bytes) ?? '')) return null;
    try {
      // The pixel limit stops a small file that unfolds into a huge picture.
      const picture = sharp(bytes, { limitInputPixels: 50_000_000, failOn: 'error' }).rotate().resize(2000, 2000, { fit: 'inside', withoutEnlargement: true });
      bytes = await (secret ? picture.jpeg({ quality: 88 }) : picture.webp({ quality: 84 })).toBuffer();
    } catch { return null; }
    [type, ending] = secret ? ['image/jpeg', 'jpg'] : ['image/webp', 'webp'];
  }
  const kept = `${folder}/${crypto.randomUUID()}.${ending}`;
  const { error } = await storage.from(bucket).upload(kept, bytes, { contentType: type });
  if (error) { console.error('file not kept', error.message); return null; }
  return kept;
}

/** Empties the folders of people who have left, and uploads that were never finished. */
export async function sweepFiles(): Promise<boolean> {
  const db = admin();
  const old = await db.rpc('old_incoming');
  if (old.data?.length) await db.storage.from('incoming').remove(old.data);
  const { data: chores, error } = await db.rpc('chores');
  let clean = !error && !old.error;
  for (const { folder, bucket } of (chores ?? []) as { folder: string; bucket: string }[]) {
    const files = db.storage.from(bucket);
    for (;;) {
      const { data, error: unread } = await files.list(folder, { limit: 100 });
      if (unread) { clean = false; break; }
      if (!data.length) { await db.rpc('chore_done', { folder, bucket }); break; }
      const gone = await files.remove(data.map((file) => `${folder}/${file.name}`));
      if (gone.error || !gone.data.length) { clean = false; break; }
    }
  }
  if (!clean) console.error('some files are still waiting to be deleted');
  return clean;
}
