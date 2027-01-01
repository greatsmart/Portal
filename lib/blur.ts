import type { CSSProperties } from 'react';
import tiny from './blur.json';

/** A very small, blurred copy of a sample photo, shown while the real one loads. Members' photos get a soft moving grey instead. */
export const blur = (path: string): { style?: CSSProperties; className: string } => {
  const copy = (tiny as Record<string, string>)[path];
  return copy ? { className: 'blur-up', style: { backgroundImage: `url(${copy})` } } : { className: 'blur-wait' };
};
