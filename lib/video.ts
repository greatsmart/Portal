/** Boxes inside an MP4 or MOV file that phones use for extra details, such as where it was filmed. */
const DETAILS = new Set(['udta', 'meta', 'uuid']);
const INSIDE = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl']);

/**
 * Blanks the extra details in a phone video, including its location. The boxes keep their size,
 * so the picture and sound stay where the player expects them. Returns false if it isn't an MP4 or MOV file.
 */
export function clearDetails(file: Uint8Array): boolean {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const nameAt = (at: number) => String.fromCharCode(...file.subarray(at, at + 4));
  let movie = false;
  function walk(from: number, to: number) {
    let at = from;
    while (at + 8 <= to) {
      let size = view.getUint32(at);
      let head = 8;
      if (size === 1) {
        if (at + 16 > to) return;
        size = Number(view.getBigUint64(at + 8));
        head = 16;
      } else if (size === 0) size = to - at;
      if (size < head || at + size > to) return;
      const name = nameAt(at + 4);
      if (name === 'moov') movie = true;
      if (DETAILS.has(name)) {
        file.set([0x66, 0x72, 0x65, 0x65], at + 4); // "free": players skip it
        file.fill(0, at + head, at + size);
      } else if (INSIDE.has(name)) walk(at + head, at + size);
      at += size;
    }
  }
  walk(0, file.length);
  return movie;
}
