'use client';

import { useRef, useState } from 'react';
import { browserDb } from '@/lib/supabase/browser';
import { isLive, photoUrl } from '@/lib/supabase/config';

const MAX = 8;

/** Shrinks a phone photo before upload. Redrawing it also removes the location stored inside the file. */
async function shrink(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.82));
  if (!blob) throw new Error('unreadable');
  return blob;
}

export function PhotoPicker({ userId, initial = [] }: { userId: string | null; initial?: string[] }) {
  const [photos, setPhotos] = useState(initial);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);

  async function add(files: File[]) {
    setError('');
    if (!isLive || !userId) return setError('Photos can be added when Portal launches.');
    const chosen = files.slice(0, MAX - photos.length);
    if (chosen.length < files.length) setError(`A listing can have up to ${MAX} photos.`);
    setBusy(chosen.length);
    for (const file of chosen) {
      try {
        const blob = await shrink(file);
        const path = `${userId}/${crypto.randomUUID()}.${blob.type === 'image/webp' ? 'webp' : 'png'}`;
        const { error: failed } = await browserDb().storage.from('photos').upload(path, blob, { contentType: blob.type });
        if (failed) throw failed;
        setPhotos((now) => [...now, path]);
      } catch {
        setError(`${file.name} couldn’t be added. Try a JPG or PNG photo.`);
      }
      setBusy((n) => n - 1);
    }
  }

  return (
    <div className="field">
      <span className="label" id="photos-label">Photos</span>
      <p className="hint">Up to {MAX}. The first one is the cover. Without photos, your listing shows a painted sign.</p>
      {photos.length > 0 && (
        <ul className="photo-row">
          {photos.map((path, i) => (
            <li key={path}>
              <img src={photoUrl(path)} alt={`Photo ${i + 1}`} />
              <input type="hidden" name="photos" value={path} />
              <button type="button" onClick={() => setPhotos(photos.filter((p) => p !== path))}>
                Remove<span className="sr"> photo {i + 1}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {photos.length < MAX && (
        <button type="button" className="button button-quiet" disabled={busy > 0} onClick={() => input.current?.click()}>
          {busy > 0 ? `Adding ${busy} photo${busy === 1 ? '' : 's'}…` : 'Add photos'}
        </button>
      )}
      <input
        ref={input} type="file" accept="image/*" multiple hidden aria-labelledby="photos-label"
        onChange={(event) => { void add([...(event.target.files ?? [])]); event.target.value = ''; }}
      />
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
    </div>
  );
}
