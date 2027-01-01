'use client';

import Link from 'next/link';
import { useState } from 'react';
import { PREVIEW } from '@/lib/look';
import { Icon } from './icons';

/** Says that this is a preview and asks for an opinion, in one line. Closing it lasts until the browser is closed. */
export function PreviewBar() {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <aside className="preview-bar" aria-label="About this preview">
      <p>Preview, made-up people</p>
      <Link href="/ready">Would you use Portal?</Link>
      <button type="button" onClick={() => { document.cookie = `${PREVIEW}=closed; path=/; samesite=lax`; setOpen(false); }}><Icon name="close" size={18} /><span className="sr">Close this message</span></button>
    </aside>
  );
}
