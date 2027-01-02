/** What a file is, from its own first bytes. The name and type that come with it can be made up. */
export function kindOf(b: Uint8Array): 'jpg' | 'png' | 'webp' | 'video' | null {
  const text = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b[0] === 0x89 && text(1, 8) === 'PNG\r\n\x1a\n') return 'png';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'webp';
  return text(4, 8) === 'ftyp' ? 'video' : null;
}

const BOXES = new Set(['ftyp', 'moov', 'mdat', 'free', 'skip', 'wide', 'moof', 'mfra', 'sidx', 'styp', 'pnot', 'uuid', 'meta', 'udta', 'prft', 'emsg']);
/** True for a whole MP4 or MOV with a picture in it and nothing hidden after the end. */
export function isVideo(b: Uint8Array): boolean {
  if (kindOf(b) !== 'video') return false;
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let at = 0, movie = false, data = false;
  while (at < b.length) {
    if (at + 8 > b.length) return false;
    let size = view.getUint32(at);
    const name = String.fromCharCode(...b.subarray(at + 4, at + 8));
    if (size === 1) { if (at + 16 > b.length) return false; size = Number(view.getBigUint64(at + 8)); } else if (size === 0) size = b.length - at;
    if (!BOXES.has(name) || size < 8 || at + size > b.length) return false;
    // The track that holds pictures says "vide" in its handler box.
    if (name === 'moov') movie = new TextDecoder('latin1').decode(b.subarray(at, at + size)).includes('vide');
    if (name === 'mdat') data = true;
    at += size;
  }
  return movie && data;
}
