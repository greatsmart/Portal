import type { CSSProperties } from 'react';

// The same drawing and timing as the loading screen on Smart's Solvaura dashboard. The styles are under "Loading screen" in globals.css.
const LETTERS: [x: number, path: string][] = [
  [-1.1, 'M12 -104V0H30V-49L70 0H92L45 -55L89 -104H68L30 -61V-104Z'],
  [114.6, 'M24 -52Q24 -63 29 -71Q33 -79 41 -84Q49 -89 60 -89Q70 -89 78 -84Q86 -79 90 -71Q95 -63 95 -52Q95 -41 90 -33Q86 -25 78 -20Q70 -15 60 -15Q49 -15 41 -20Q33 -25 29 -33Q24 -41 24 -52ZM6 -52Q6 -40 10 -30Q14 -21 21 -13Q28 -6 38 -2Q48 2 60 2Q71 2 81 -2Q91 -6 98 -13Q106 -21 110 -30Q114 -40 114 -52Q114 -64 110 -74Q106 -83 98 -91Q91 -98 81 -102Q71 -106 60 -106Q48 -106 38 -102Q28 -98 21 -91Q14 -83 10 -74Q6 -64 6 -52Z'],
  [257.7, 'M18 -34 5 -24Q9 -17 15 -11Q21 -5 28 -1Q36 2 45 2Q52 2 58 0Q64 -2 69 -6Q74 -10 77 -16Q80 -22 80 -29Q80 -36 77 -41Q75 -46 71 -50Q67 -53 63 -56Q58 -58 53 -60Q45 -63 40 -66Q35 -69 32 -72Q30 -75 30 -79Q30 -83 33 -87Q37 -90 44 -90Q49 -90 53 -88Q57 -86 60 -83Q63 -79 65 -76L79 -84Q77 -89 72 -94Q67 -99 60 -103Q53 -106 44 -106Q35 -106 27 -102Q20 -99 16 -92Q11 -86 11 -78Q11 -71 14 -65Q17 -60 21 -57Q26 -53 30 -51Q35 -49 39 -47Q46 -45 51 -43Q56 -40 58 -37Q61 -33 61 -27Q61 -21 57 -17Q52 -14 45 -14Q39 -14 35 -16Q30 -19 26 -23Q22 -27 18 -34Z'],
  [367.5, 'M31 -63 63 -10 94 -63 101 0H120L105 -109L63 -39L20 -109L6 0H24Z'],
  [516.5, 'M24 -52Q24 -63 29 -71Q33 -79 41 -84Q49 -89 60 -89Q70 -89 78 -84Q86 -79 90 -71Q95 -63 95 -52Q95 -41 90 -33Q86 -25 78 -20Q70 -15 60 -15Q49 -15 41 -20Q33 -25 29 -33Q24 -41 24 -52ZM6 -52Q6 -40 10 -30Q14 -21 21 -13Q28 -6 38 -2Q48 2 60 2Q71 2 81 -2Q91 -6 98 -13Q106 -21 110 -30Q114 -40 114 -52Q114 -64 110 -74Q106 -83 98 -91Q91 -98 81 -102Q71 -106 60 -106Q48 -106 38 -102Q28 -98 21 -91Q14 -83 10 -74Q6 -64 6 -52Z'],
  [659.6, 'M12 -104V0H29V-39H40L66 0H87L58 -41Q61 -42 63 -43Q72 -47 76 -55Q81 -62 81 -72Q81 -82 76 -89Q72 -96 63 -100Q55 -104 44 -104ZM29 -54V-89H43Q49 -89 53 -87Q58 -85 60 -81Q63 -77 63 -71Q63 -66 60 -62Q58 -58 53 -56Q49 -54 43 -54Z'],
  [771.7, 'M69 -104 45 -60 21 -104H0L36 -44V0H54V-44L89 -104Z'],
  [884.8, 'M88 -104V-34L12 -109V0H29V-70L105 5V-104Z'],
];
const after = (d: number, dur?: number) => ({ '--d': `${d}s`, ...(dur && { '--dur': `${dur}s` }) }) as CSSProperties;

/** Covers the page while it opens, draws the KOSMORYN logo, then fades. CSS alone runs it, so it always clears even if scripts fail. */
export const Loader = () => (
  <div className="loader" aria-hidden="true">
    <svg viewBox="-49.5 57 1099.1 1092">
      <mask id="cut-upper" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000">
        <rect width="1000" height="1000" fill="#fff" />
        <path className="cut" pathLength="1" d="M389 389V537" stroke="#000" strokeWidth="74" style={after(0.475, 0.1375)} />
      </mask>
      <mask id="cut-lower" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000">
        <rect width="1000" height="1000" fill="#fff" />
        <path className="cut" pathLength="1" d="M611 463V611" stroke="#000" strokeWidth="74" style={after(1.4375, 0.1375)} />
      </mask>
      <g fill="none" stroke="currentColor" strokeWidth="46">
        <path className="ring" pathLength="1" d="M775.8 268.6A360 360 0 1 0 860 500H745" />
        <path className="line" pathLength="1" d="M685 389H389V537H685V685H389" mask="url(#cut-lower)" style={after(0.2)} />
        <path className="line" pathLength="1" d="M611 315H315V463H611V611H315" mask="url(#cut-upper)" style={after(0.75)} />
      </g>
      {LETTERS.map(([x, path], i) => (
        <g key={x} transform={`translate(${x} 1083)`}>
          <path className="letter" fill="currentColor" d={path} style={after(1.95 + i * 0.08)} />
        </g>
      ))}
    </svg>
  </div>
);
