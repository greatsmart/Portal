import Link from 'next/link';
import { pieces } from '@/lib/catalog';

/** Somebody's words, with @people and #topics as links. */
export const Rich = ({ children }: { children: string }) => (
  <>
    {pieces(children).map((p, i) => (p.kind === 'text' ? p.text : (
      <Link key={i} className="tagged" href={p.kind === 'person' ? `/u/${p.text.slice(1).toLowerCase()}` : `/reels?topic=${encodeURIComponent(p.text.slice(1).toLowerCase())}`}>{p.text}</Link>
    )))}
  </>
);
