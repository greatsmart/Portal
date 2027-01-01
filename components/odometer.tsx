import type { CSSProperties } from 'react';

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
/** A number whose digits roll to their new value, like the distance counter in a car. Read aloud as plain text. */
export const Odometer = ({ children }: { children: string }) => (
  <span className="odo"><span className="sr">{children}</span>
    <span aria-hidden="true">{[...children].map((c, i, all) => (/\d/.test(c)
      ? <span key={`n${all.length - i}`} className="odo-wheel"><span style={{ '--n': c } as CSSProperties}>{DIGITS.map((n) => <i key={n}>{n}</i>)}</span></span>
      : <span key={`c${all.length - i}`}>{c}</span>))}</span>
  </span>
);
