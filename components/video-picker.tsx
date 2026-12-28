'use client';

import { useEffect, useRef, useState } from 'react';
import { browserDb } from '@/lib/supabase/browser';
import { isLive } from '@/lib/supabase/config';
import { clearDetails } from '@/lib/video';

const MAX_BYTES = 50 * 1024 * 1024;
const MAX_SECONDS = 90;
class Refused extends Error {}

/** Reads the length of a video and takes its cover picture. */
async function look(url: string): Promise<{ cover: Blob }> {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = url;
  const once = (event: string) => new Promise<void>((resolve, reject) => {
    const late = setTimeout(() => reject(new Refused('We couldn’t read that video. Try an MP4 from your phone’s gallery.')), 15_000);
    video.addEventListener(event, () => { clearTimeout(late); resolve(); }, { once: true });
    video.addEventListener('error', () => { clearTimeout(late); reject(new Refused('We couldn’t read that video. Try an MP4 from your phone’s gallery.')); }, { once: true });
  });
  await once('loadeddata');
  if (video.duration > MAX_SECONDS + 1) throw new Refused(`Keep the video to ${MAX_SECONDS} seconds or less.`);
  const moved = once('seeked');
  video.currentTime = Math.min(0.5, video.duration / 2);
  await moved;
  const scale = Math.min(1, 1080 / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
  const cover = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.8));
  if (!cover) throw new Refused('We couldn’t read that video. Try an MP4 from your phone’s gallery.');
  return { cover };
}

export function VideoPicker({ userId, onChange }: { userId: string; onChange: (has: boolean) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [shown, setShown] = useState('');
  const [paths, setPaths] = useState<{ video: string; poster: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => { if (shown) URL.revokeObjectURL(shown); }, [shown]);

  function clear() {
    setShown('');
    setPaths(null);
    onChange(false);
  }
  async function add(file: File) {
    setError('');
    if (file.size > MAX_BYTES) return setError('That video is over 50 MB. Trim it, or send it to yourself on WhatsApp first to make it smaller.');
    setBusy(true);
    const url = URL.createObjectURL(file);
    try {
      const { cover } = await look(url);
      if (isLive) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (!clearDetails(bytes)) throw new Refused('That isn’t an MP4 or MOV video. Try one from your phone’s gallery.');
        const name = `${userId}/${crypto.randomUUID()}`;
        const type = /quicktime|\.mov$/i.test(`${file.type} ${file.name}`) ? 'video/quicktime' : 'video/mp4';
        const picture = `${name}.${cover.type === 'image/webp' ? 'webp' : 'png'}`;
        const video = `${name}.${type === 'video/mp4' ? 'mp4' : 'mov'}`;
        const storage = browserDb().storage;
        const sent = await Promise.all([
          storage.from('photos').upload(picture, cover, { contentType: cover.type }),
          storage.from('videos').upload(video, new Blob([bytes], { type }), { contentType: type }),
        ]);
        if (sent.some((s) => s.error)) throw new Refused('The video didn’t upload. Check your connection and try again.');
        setPaths({ video, poster: picture });
      }
      setShown(url);
      onChange(true);
    } catch (reason) {
      URL.revokeObjectURL(url);
      setError(reason instanceof Refused ? reason.message : 'The video didn’t upload. Check your connection and try again.');
    }
    setBusy(false);
  }

  return (
    <div className="field">
      <span className="label" id="video-label">Video</span>
      <p className="hint">Upright, up to {MAX_SECONDS} seconds. We remove the location stored inside it.</p>
      {shown ? (
        <div className="video-picked">
          <video src={shown} controls playsInline loop />
          {paths && <><input type="hidden" name="video" value={paths.video} /><input type="hidden" name="poster" value={paths.poster} /></>}
          <button type="button" className="link-button" onClick={clear}>Remove video</button>
        </div>
      ) : <button type="button" className="button button-quiet" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Adding your video…' : 'Add a video'}</button>}
      <input ref={input} type="file" accept="video/mp4,video/quicktime,video/*" hidden aria-labelledby="video-label"
        onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void add(file); }} />
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
    </div>
  );
}
