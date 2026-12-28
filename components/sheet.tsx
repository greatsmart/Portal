'use client';

import { useRef, useState, type ReactNode } from 'react';
import { Icon } from './icons';

/** A button that opens a panel: from the bottom on phones, in the middle on larger screens. */
export function Sheet({ button, title, className = 'button', children }: {
  button: ReactNode; title: string; className?: string; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => { setOpen(true); dialog.current?.showModal(); }}>{button}</button>
      <dialog
        ref={dialog} className="sheet" aria-label={title} onClose={(event) => { if (event.target === dialog.current) setOpen(false); }}
        onClick={(event) => { if (event.target === dialog.current) dialog.current?.close(); }}
      >
        {open && (
          <div className="sheet-body">
            <header>
              <h2>{title}</h2>
              <button type="button" className="round" onClick={() => dialog.current?.close()}><Icon name="close" /><span className="sr">Close</span></button>
            </header>
            {children}
          </div>
        )}
      </dialog>
    </>
  );
}
