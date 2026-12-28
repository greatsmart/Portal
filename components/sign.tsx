import { CATEGORIES, type Category } from '@/lib/catalog';

const PICTURES: Record<Category, React.ReactNode> = {
  homes_rent: <><path d="M6 30 32 9l26 21" /><path d="M13 27v26h38V27" /><path d="M27 53V38h10v15" /></>,
  homes_sale: <><path d="M4 26 32 8l28 18" /><path d="M10 24v29h44V24" /><path d="M10 38h44M28 53V42h8v11M18 31h6M40 31h6" /></>,
  land: <><path d="M6 48 20 18h24l14 30z" /><path d="M32 18v30M13 33h38" /></>,
  car_hire: <><path d="M5 42V32l8-3 7-12h22l9 12 8 3v10z" /><circle cx="18" cy="43" r="6" /><circle cx="46" cy="43" r="6" /><path d="M31 17v12M15 29h35" /></>,
  home_repair: <><path d="M12 10h26v13H12z" /><path d="M38 16h10v14H28v8" /><path d="M24 38h8v17h-8z" /></>,
  ac_equipment: <><path d="M5 12h54v20H5z" /><path d="M11 26h42M48 18h4" /><path d="M18 39c-4 5 4 8 0 14M32 39c-4 5 4 8 0 14M46 39c-4 5 4 8 0 14" /></>,
  car_repair: <><path d="M43 8a13 13 0 0 0-15 17L8 45a7 7 0 0 0 10 10l20-20A13 13 0 0 0 55 20l-8 8-8-3-3-8z" /></>,
};

/** The painted board a listing shows when it has no photo. */
export function Sign({ category, large = false }: { category: Category; large?: boolean }) {
  return (
    <div className={`sign sign-${category}${large ? ' sign-large' : ''}`} aria-hidden="true">
      <span className="sign-word">{CATEGORIES[category].sign}</span>
      <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
        {PICTURES[category]}
      </svg>
    </div>
  );
}
