import type { Category } from '@/lib/catalog';

const SHAPES = {
  home: <><path d="M3 11 12 3l9 8" /><path d="M5 9.500V21h14V9.500" /><path d="M10 21v-6h4v6" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m16.500 16.500 4.500 4.500" /></>,
  sliders: <><path d="M3 6h9M17 6h4M3 12h3M11 12h10M3 18h9M17 18h4" /><circle cx="14.500" cy="6" r="2.300" /><circle cx="8.500" cy="12" r="2.300" /><circle cx="14.500" cy="18" r="2.300" /></>,
  wanted: <><path d="M4 10v4h3l9 5V5l-9 5z" /><path d="M7 14l1.500 6h3L10 15.600M19.500 9.500a4 4 0 0 1 0 5" /></>,
  video: <><rect x="3" y="6" width="12.500" height="12" rx="3" /><path d="m15.500 11 5.500-3.500v9L15.500 13" /></>,
  bulb: <><path d="M8.500 15.500a6.500 6.500 0 1 1 7 0V18h-7z" /><path d="M10 21h4" /></>,
  store: <><path d="M4 10v10h16V10M3 9l2-5h14l2 5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  bell: <><path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7z" /><path d="M10 20.500a2.200 2.200 0 0 0 4 0" /></>,
  chat: <path d="M4 5h16v11H11l-5 4v-4H4z" />,
  heart: <path d="M12 20.500S3.500 15.500 3.500 9.300A4.600 4.600 0 0 1 12 6.800a4.600 4.600 0 0 1 8.500 2.500c0 6.200-8.500 11.200-8.500 11.200z" />,
  comment: <path d="M20.500 11.500a8 8 0 0 1-11.700 7.100L4 20l1.300-4.500A8 8 0 1 1 20.500 11.500z" />,
  share: <><path d="M21 3 10.500 13.500" /><path d="m21 3-6.500 18-4-7.500L3 9.500z" /></>,
  save: <path d="M6 3.500h12V21l-6-4.500L6 21z" />,
  more: <><circle cx="5" cy="12" r="1.200" /><circle cx="12" cy="12" r="1.200" /><circle cx="19" cy="12" r="1.200" /></>,
  close: <path d="m5 5 14 14M19 5 5 19" />,
  left: <path d="m15 5-7 7 7 7" />,
  right: <path d="m9 5 7 7-7 7" />,
  pin: <><path d="M12 21s-7-6.500-7-11.500a7 7 0 0 1 14 0C19 14.500 12 21 12 21z" /><circle cx="12" cy="9.500" r="2.500" /></>,
  photo: <><path d="M3 5h18v14H3z" /><path d="m3 16 5.500-5 4 4 3-2.500L21 17" /><circle cx="16" cy="9" r="1.500" /></>,
  tag: <><path d="M3 3h9l9 9-9 9-9-9z" /><circle cx="7.500" cy="7.500" r="1.300" /></>,
  ask: <><circle cx="12" cy="12" r="9" /><path d="M9.200 9.300a2.900 2.900 0 1 1 4 2.700c-.8.400-1.200.9-1.200 1.900" /><path d="M12 17.200v.1" /></>,
  bed: <><path d="M3 19V6M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-8v6" /><circle cx="6.500" cy="12" r="1.800" /></>,
  bath: <><path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z" /><path d="M6 12V6a2.500 2.500 0 0 1 5 0M7 19l-1 2M17 19l1 2" /></>,
  seat: <><circle cx="9" cy="7.500" r="3.500" /><path d="M2.500 20a6.500 6.500 0 0 1 13 0M16 4.500a3.500 3.500 0 0 1 0 6.500M18.500 14a6.500 6.500 0 0 1 3 6" /></>,
  spark: <><path d="M11 4c.7 4.600 2.400 6.300 7 7-4.600.7-6.300 2.400-7 7-.7-4.600-2.400-6.300-7-7 4.600-.7 6.300-2.400 7-7z" /><path d="M19 16.500v4M17 18.500h4" /></>,
  shield: <><path d="M12 3 4.500 6v5.500c0 4.700 3.200 8 7.500 9.500 4.300-1.500 7.500-4.800 7.500-9.500V6z" /><path d="m8.800 11.800 2.300 2.300 4.200-4.400" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  check: <path d="m5 12.500 4.500 4.500L19 7.500" />,
  phone: <path d="M5 3.500h4l1.500 5-2.300 1.700a12 12 0 0 0 5.600 5.600l1.700-2.300 5 1.500v4c0 1-.8 1.500-1.500 1.500C10.500 20.500 3.500 13.500 3.500 5c0-.7.500-1.500 1.500-1.500z" />,
  reels: <><rect x="4" y="3" width="16" height="18" rx="4" /><path d="m10 8.500 5.500 3.500L10 15.500z" /></>,
  live: <><circle cx="12" cy="12" r="2.500" /><path d="M7.500 16.500a6.400 6.400 0 0 1 0-9M16.500 7.500a6.400 6.400 0 0 1 0 9M4.700 19.300a10.300 10.300 0 0 1 0-14.600M19.300 4.700a10.300 10.300 0 0 1 0 14.600" /></>,
  gift: <><path d="M3.500 8.500h17v4h-17zM5 12.500h14V21H5zM12 8.500V21" /><path d="M12 8.500S10.500 3 7.800 3.500 8 8.500 12 8.500zM12 8.500s1.500-5.500 4.200-5-.2 5-4.200 5z" /></>,
  sound: <><path d="M4 9.500v5h4l5 4v-13l-5 4z" /><path d="M16.500 9a4.500 4.500 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11" /></>,
  mute: <><path d="M4 9.500v5h4l5 4v-13l-5 4z" /><path d="m17 9.500 5 5M22 9.500l-5 5" /></>,
  play: <path d="M7 4.500v15l12.500-7.500z" />,
  send: <path d="M4 12h15M13 6l6 6-6 6" />,
  menu: <path d="M4 7h16M4 12h16M4 17h10" />,
  gear: <><path d="M12.200 2.500h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.700l-.4.25a2 2 0 0 1-2 0l-.15-.1a2 2 0 0 0-2.700.75l-.2.35a2 2 0 0 0 .7 2.700l.15.1a2 2 0 0 1 1 1.700v.5a2 2 0 0 1-1 1.750l-.15.1a2 2 0 0 0-.7 2.700l.2.35a2 2 0 0 0 2.700.75l.15-.1a2 2 0 0 1 2 0l.4.25a2 2 0 0 1 1 1.700v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.700l.4-.25a2 2 0 0 1 2 0l.15.1a2 2 0 0 0 2.700-.75l.2-.35a2 2 0 0 0-.7-2.700l-.15-.1a2 2 0 0 1-1-1.750v-.5a2 2 0 0 1 1-1.700l.15-.1a2 2 0 0 0 .7-2.700l-.2-.35a2 2 0 0 0-2.700-.75l-.15.1a2 2 0 0 1-2 0l-.4-.25a2 2 0 0 1-1-1.700v-.2a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" /></>,
  moon: <path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400" /></>,
  text: <path d="M3.500 18 8.500 6l5 12M5.200 14h6.600M15 18l3-7.500 3 7.500M16 15.500h4" />,
  deal: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>,
  chart: <path d="M4 20V4M4 20h16M8.500 16v-4M13 16V8M17.500 16v-6" />,
  qr: <><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" /><path d="M14 14h2.500v2.500M20 14v6h-6" /></>,
  door: <><path d="M13 4H5v16h8" /><path d="M10 12h10M16.500 8.500 20 12l-3.500 3.500" /></>,
  school: <><path d="m2.500 9.500 9.500-5 9.500 5-9.500 5z" /><path d="M6.500 12v4.500c3 2.500 8 2.500 11 0V12M21.500 9.500V15" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>,
  file: <><path d="M6 3h8l4 4v14H6z" /><path d="M9 12h6M9 16h6" /></>,
  card: <><rect x="3" y="5.500" width="18" height="13" rx="2.500" /><path d="M3 10h18M7 15h3" /></>,
  bin: <path d="M4.500 7h15M9.500 7V4h5v3M6.500 7l1 13.500h9l1-13.500M10 11v6M14 11v6" />,
  up: <path d="m5 15 7-7 7 7" />,
  down: <path d="m5 9 7 7 7-7" />,
  flip: <><path d="M4 12a8 8 0 0 1 14-5.300L20 9M20 12a8 8 0 0 1-14 5.300L4 15" /><path d="M20 4v5h-5M4 20v-5h5" /></>,
} as const;
export type IconName = keyof typeof SHAPES;

export const Icon = ({ name, size = 22, fill = false }: { name: IconName; size?: number; fill?: boolean }) => (
  <svg className="icon" viewBox="0 0 24 24" width={size} height={size} fill={fill ? 'currentColor' : 'none'} stroke="currentColor"
    strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{SHAPES[name]}</svg>
);

const KINDS: Record<Category, React.ReactNode> = {
  homes_rent: <><path d="M6 30 32 9l26 21" /><path d="M13 27v26h38V27" /><path d="M27 53V38h10v15" /></>,
  roommates: <><circle cx="22" cy="20" r="9" /><circle cx="45" cy="24" r="7" /><path d="M5 54a17 17 0 0 1 34 0M43 39a14 14 0 0 1 16 15" /></>,
  homes_sale: <><path d="M4 26 32 8l28 18" /><path d="M10 24v29h44V24" /><path d="M10 38h44M28 53V42h8v11M18 31h6M40 31h6" /></>,
  land: <><path d="M6 48 20 18h24l14 30z" /><path d="M32 18v30M13 33h38" /></>,
  car_hire: <><path d="M5 42V32l8-3 7-12h22l9 12 8 3v10z" /><circle cx="18" cy="43" r="6" /><circle cx="46" cy="43" r="6" /><path d="M31 17v12M15 29h35" /></>,
  home_repair: <><path d="M12 10h26v13H12z" /><path d="M38 16h10v14H28v8" /><path d="M24 38h8v17h-8z" /></>,
  ac_equipment: <><path d="M5 12h54v20H5z" /><path d="M11 26h42M48 18h4" /><path d="M18 39c-4 5 4 8 0 14M32 39c-4 5 4 8 0 14M46 39c-4 5 4 8 0 14" /></>,
  gadgets: <><rect x="6" y="10" width="38" height="28" rx="3" /><path d="M3 48h30" /><rect x="40" y="22" width="19" height="33" rx="4" fill="none" /><path d="M48 48h3" /></>,
  gadget_repair: <><rect x="8" y="6" width="28" height="50" rx="5" /><path d="M18 48h8M24 12l-5 9 7 4-5 9" /><path d="M58 26a9 9 0 0 1-12 9L44 56M40 26a9 9 0 0 1 8-9v8l5 3 5-2" /></>,
  tutors: <><path d="M6 14h20a6 6 0 0 1 6 6v34a6 6 0 0 0-6-6H6zM58 14H38a6 6 0 0 0-6 6v34a6 6 0 0 1 6-6h20z" /><path d="M14 25h9M41 25h9M14 35h9M41 35h9" /></>,
  online_services: <><rect x="8" y="12" width="48" height="32" rx="4" /><path d="M3 54h58M26 23l-7 6 7 6M38 23l7 6-7 6" /></>,
  beauty: <><path d="M6 20h12l5-8h18l5 8h12v32H6z" /><circle cx="32" cy="35" r="10" /></>,
  car_repair: <><path d="M43 8a13 13 0 0 0-15 17L8 45a7 7 0 0 0 10 10l20-20A13 13 0 0 0 55 20l-8 8-8-3-3-8z" /></>,
};

export const KindIcon = ({ category, size = 28 }: { category: Category; size?: number }) => (
  <svg viewBox="0 0 64 64" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {KINDS[category]}
  </svg>
);

/** An open-ended spanner that points up and to the right. */
const Spanner = ({ x, y, tone, long = 15, scale = 1 }: { x: number; y: number; tone: string; long?: number; scale?: number }) => (
  <path className={tone} transform={`translate(${x} ${y}) rotate(45) scale(${scale})`} d={`M-3 ${long}V-6.600A8 8 0 0 1-4-21v6.500l4 2.500 4-2.500V-21A8 8 0 0 1 3-6.600V${long}a3 3 0 0 1-6 0z`} />
);
const roof = 'M4 29 30 6l26 23M40 14V9.500h8v12';

/** Smart's chosen style: thin lines, with one detail in blue (k-blue) or teal (k-teal). */
const DRAWINGS: Record<ArtKind, React.ReactNode> = {
  homes_rent: <><path d={`${roof}M10 25v26a3 3 0 0 0 3 3h12V38a3 3 0 0 1 3-3h7`} /><g className="k-blue" transform="translate(50 42) rotate(45)"><path d="M-3-1.050V19h6v-4.500h3.500V9H3V-1.050A8.500 8.500 0 1 0-3-1.050z" /><circle cy="-11" r="1.200" /></g></>,
  roommates: <><circle cx="20" cy="14" r="9" /><circle cx="45" cy="14.500" r="7.500" /><path d="M18 47H7a3 3 0 0 1-3-3c0-9 7-15.500 16-15.500 5 0 9 2 12 5 3-3 7-5 12-5 9 0 16 6.500 16 15.500a3 3 0 0 1-3 3H46" /><path className="k-teal" d="M32 58 22.500 48.500a6.200 6.200 0 0 1 8.800-8.800l.7.700.7-.700a6.200 6.200 0 0 1 8.800 8.800z" /></>,
  homes_sale: <><path d={`${roof}M10 25v26a3 3 0 0 0 3 3h20M24 54V35`} /><g className="k-blue"><path d="M34 33h11l16 15.500a2.500 2.500 0 0 1 0 3.500L52.500 60.500a2.500 2.500 0 0 1-3.500 0L33 45V34a1 1 0 0 1 1-1z" /><circle cx="39.500" cy="39.500" r="1.200" /></g></>,
  land: <><path d="M26 23.500 2 37l30 17 30-17-24-13.500M17 28.500l30 17M47 28.500l-30 17" /><path className="k-blue" d="M32 15v19" /><circle className="k-blue" cx="32" cy="9" r="6" /></>,
  car_hire: <><path d="M10 54H6a3 3 0 0 1-3-3v-9c0-4 2-6 6-6.500l6-8c1.500-2 3-2.500 5-2.500h13c3 0 5 1 7 3l8 7.500 9 2c3 .700 4 3 4 6v7a3 3 0 0 1-3 3h-4M22 54h20M12 36h35M29 25.500V36" /><circle cx="16" cy="54" r="6" /><circle cx="48" cy="54" r="6" /><g className="k-blue"><circle cx="17" cy="12" r="3.800" /><path d="M21 12h14M31 12v3.500M53 22.500c-5-5-8-8.500-8-12.500a8 8 0 0 1 16 0c0 4-3 7.500-8 12.500z" /><circle cx="53" cy="10" r="1.800" /></g></>,
  home_repair: <><g transform="translate(31 33) rotate(-45)"><path d="M-14-25H2c6 0 10 2 13 8-5-2.500-8-2-11 .500V-12h-7v-3.500h-11zM-4 13v14a3.500 3.500 0 0 0 7 0V13M-4-12v4M3-12v3" /></g><Spanner tone="k-teal" x={37} y={28} long={25} scale={1.15} /></>,
  ac_equipment: <><rect x="3" y="6" width="58" height="27" rx="6" /><path d="M12 33v-5a2 2 0 0 1 2-2h36a2 2 0 0 1 2 2v5" /><path className="k-teal" d="M46 15h7M20 40c-5 6 4 10-1 17M33 40c-5 6 4 10-1 17M46 40c-5 6 4 10-1 17" /></>,
  gadgets: <><path d="M8 42V13a4 4 0 0 1 4-4h38a4 4 0 0 1 4 4v7M36 50H9c-4 0-6-2.500-6-7h16l2 2h15" /><path className="k-teal" d="m15 26 7-9M21 26l6-8" /><g className="k-blue"><rect x="41" y="26" width="20" height="33" rx="4" /><path d="M48.500 31.500h5M50 53.500h2" /></g></>,
  gadget_repair: <><path d="M44 14V9a5 5 0 0 0-5-5H15a5 5 0 0 0-5 5v46a5 5 0 0 0 5 5h24a5 5 0 0 0 5-5v-9M23 10.500h8M23 53.500h8" /><Spanner tone="k-teal" x={42} y={34} /></>,
  tutors: <><path d="M32 17v34M43 12.500c-4 .700-8 2-11 4.500-5-4-12-5-20-5v34c8 0 15 1 20 5 5-4 12-5 20-5v-8M12 17H8a3 3 0 0 0-3 3v32c10 0 20 1 27 5 7-4 17-5 27-5V31" /><path className="k-teal" transform="translate(50 21) rotate(40)" d="M-3.500-17h7V6L0 13l-3.500-7zM-3.500-11h7" /></>,
  online_services: <><path d="M10 47V24a4 4 0 0 1 4-4h36a4 4 0 0 1 4 4v23M3 50h21l3 2.500h10l3-2.500h21c0 4.500-3 7-7 7H10c-4 0-7-2.500-7-7z" /><path className="k-teal" d="m26 28-6 6 6 6M38 28l6 6-6 6" /><path className="k-teal" strokeDasharray="3.500 5" d="M35 12a16 16 0 0 1 26 18" /></>,
  beauty: <><path d="m45 15-3-4.500a3 3 0 0 0-2.500-1.500H25a3 3 0 0 0-3 2l-2.500 6H9a5 5 0 0 0-5 5v28a5 5 0 0 0 5 5h46a5 5 0 0 0 5-5V25M9 12h6M10 25h4" /><circle cx="32" cy="37" r="13.500" /><circle className="k-teal" cx="32" cy="37" r="7.800" /><path className="k-teal k-full" d="M55 3c1 5 3 7 8 8-5 1-7 3-8 8-1-5-3-7-8-8 5-1 7-3 8-8z" /></>,
  car_repair: <><path d="m12 26 5-13.500A5 5 0 0 1 22 9h20a5 5 0 0 1 5 3.500l2.500 7M4 21h6M32 49H17v5a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3V35c0-6 2-9 7-9h27M24 42h12" /><ellipse cx="14.500" cy="35" rx="3.500" ry="2.500" /><Spanner tone="k-blue" x={47} y={43} /></>,
  campus: <><path d="M4 25 32 11l28 14-28 14zM14 31v14c0 4.500 8 8 18 8s18-3.500 18-8V31" /><path className="k-teal" d="M32 25l24 5v13" /><circle className="k-teal" cx="56" cy="47" r="3.500" /></>,
  requests: <><path d="M52 21v-6a6 6 0 0 0-6-6H10a6 6 0 0 0-6 6v23a6 6 0 0 0 6 6h4v11l12-11M15 20h24M15 31h10" /><g className="k-blue"><circle cx="43" cy="39" r="11" /><path d="m51 47 9 9" /></g></>,
  everything: <><rect x="5" y="5" width="23" height="23" rx="5" /><rect x="36" y="5" width="23" height="23" rx="5" /><rect x="5" y="36" width="23" height="23" rx="5" /><g className="k-teal"><circle cx="46" cy="46" r="9.500" /><path d="m53 53 7 7" /></g></>,
};
export type ArtKind = Category | 'campus' | 'requests' | 'everything';
/** The drawing of a kind, for anywhere bigger than a line of text. Its box sets the size and the colours. */
export const KindArt = ({ kind }: { kind: ArtKind }) => (
  <svg className="kind-art" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2.800" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{DRAWINGS[kind]}</svg>
);

/** The picture that goes with a fact such as “3 bedrooms”. */
export const factIcon = (fact: string) =>
  /bedroom/.test(fact) ? 'bed' : /bathroom/.test(fact) ? 'bath' : /seat/.test(fact) ? 'seat' : 'tag';
