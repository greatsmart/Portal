/** Grey shapes in the place of what is coming, so the page doesn't jump when it arrives. */
export const SkeletonGrid = ({ title }: { title: string }) => (
  <div className="wrap page" role="status">
    <span className="sr">Loading {title}…</span>
    <div className="bone bone-title" />
    <ul className="grid" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6, 7].map((n) => <li key={n} className="card"><div className="bone bone-photo" /><div className="card-body"><div className="bone" /><div className="bone bone-short" /></div></li>)}</ul>
  </div>
);
export const SkeletonList = ({ title }: { title: string }) => (
  <div className="narrow page" role="status">
    <span className="sr">Loading {title}…</span>
    <div className="bone bone-title" />
    <ul className="inbox" aria-hidden="true">{[0, 1, 2, 3, 4].map((n) => <li key={n}><div className="bone bone-face" /><div><div className="bone" /><div className="bone bone-short" /></div></li>)}</ul>
  </div>
);
