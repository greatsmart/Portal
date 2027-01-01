import { priceParts, type PriceUnit } from '@/lib/catalog';

/** The price of a listing, with the amount first and “/ year” smaller beside it. */
export function Price({ of }: { of: { price: number | null; price_unit: PriceUnit; currency: string } }) {
  const [amount, per] = priceParts(of.price, of.price_unit, of.currency);
  return <>{amount}{per && <small className="per"> {per}</small>}</>;
}
