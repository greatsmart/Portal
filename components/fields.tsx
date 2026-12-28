import { AREAS, CATEGORIES, CATEGORY_KEYS } from '@/lib/catalog';

export function CategorySelect({ value, any, id, onPick }: { value?: string; any?: string; id?: string; onPick?: (value: string) => void }) {
  return (
    <select name="category" id={id} defaultValue={value ?? ''} required={!any} onChange={onPick && ((event) => onPick(event.target.value))}>
      {any ? <option value="">{any}</option> : <option value="" disabled>Choose one</option>}
      {CATEGORY_KEYS.map((key) => <option key={key} value={key}>{CATEGORIES[key].name}</option>)}
    </select>
  );
}
export function AreaSelect({ value, any }: { value?: string; any?: string }) {
  const areas = value && !AREAS.includes(value) ? [value, ...AREAS] : AREAS;
  return (
    <select name="area" defaultValue={value ?? ''} required={!any}>
      {any ? <option value="">{any}</option> : <option value="" disabled>Choose an area</option>}
      {areas.map((area) => <option key={area}>{area}</option>)}
    </select>
  );
}
