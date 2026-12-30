import { CATEGORIES, CATEGORY_KEYS } from '@/lib/catalog';

export function CategorySelect({ value, any, id, onPick }: { value?: string; any?: string; id?: string; onPick?: (value: string) => void }) {
  return (
    <select name="category" id={id} defaultValue={value ?? ''} required={!any} onChange={onPick && ((event) => onPick(event.target.value))}>
      {any ? <option value="">{any}</option> : <option value="" disabled>Choose one</option>}
      {CATEGORY_KEYS.map((key) => <option key={key} value={key}>{CATEGORIES[key].name}</option>)}
    </select>
  );
}
