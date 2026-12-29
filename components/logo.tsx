/** The Portal mark: an open door that spells P. For dark backgrounds. The same drawing is in app/icon.svg. */
export const Mark = ({ size = 34 }: { size?: number }) => (
  <svg viewBox="13 2 75 96" height={size} width={Math.round(size * 0.78)} aria-hidden="true">
    <rect x="14" y="4" width="22" height="92" rx="5" fill="#fff" />
    <path fill="#c9ff4a" d="M41 14.500 79 5.200a6 6 0 0 1 7.500 5.800v56a6 6 0 0 1-7.500 5.800L41 63.500z" />
    <circle cx="74" cy="40" r="5" fill="#1a63dc" />
  </svg>
);
