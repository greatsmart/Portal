'use client';

import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { Icon } from './icons';

/** A button that opens a panel: from the bottom on phones, in the middle on larger screens. Pull the top down to close it. */
export function Sheet({ button, title, className = 'button', onOpen, children }: {
  button: ReactNode; title: string; className?: string; onOpen?: () => void; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pull = useRef<{ y: number; at: number } | null>(null);
  const [open, setOpen] = useState(false);

  function start(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'mouse' || (event.target as Element).closest('button')) return;
    pull.current = { y: event.clientY, at: event.timeStamp };
    event.currentTarget.setPointerCapture(event.pointerId);
    dialog.current!.style.transition = 'none';
  }
  const move = (event: PointerEvent) => { if (pull.current) dialog.current!.style.translate = `0 ${Math.max(0, event.clientY - pull.current.y)}px`; };
  function end(event: PointerEvent) {
    if (!pull.current) return;
    const far = event.clientY - pull.current.y;
    const speed = far / Math.max(1, event.timeStamp - pull.current.at);
    pull.current = null;
    // Handing back to the styles carries on from where the finger left it.
    dialog.current!.style.transition = '';
    dialog.current!.style.translate = '';
    if (event.type !== 'pointercancel' && (far > 120 || (far > 30 && speed > 0.5))) dialog.current!.close();
  }
  return (
    <>
      <button type="button" className={className} aria-haspopup="dialog" onClick={() => { setOpen(true); onOpen?.(); dialog.current?.showModal(); }}>{button}</button>
      <dialog
        ref={dialog} className="sheet" aria-label={title} onClose={(event) => { if (event.target === dialog.current) setOpen(false); }}
        // Following a link, or sending a search, leaves the panel behind.
        onClick={(event) => { if (event.target === dialog.current || (event.target as Element).closest('a[href]')) dialog.current?.close(); }}
        onSubmit={(event) => { if ((event.target as HTMLFormElement).matches('[data-go]')) dialog.current?.close(); }}
      >
        {open && (
          <div className="sheet-body">
            <div className="sheet-top" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
              <h2>{title}</h2>
              <button type="button" className="round" onClick={() => dialog.current?.close()}><Icon name="close" /><span className="sr">Close</span></button>
            </div>
            {children}
          </div>
        )}
      </dialog>
    </>
  );
}
