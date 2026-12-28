import { photoUrl } from '@/lib/supabase/config';
import type { Person } from '@/lib/types';
import { Icon } from './icons';

export const Checked = () => <span className="checked"><Icon name="check" size={13} />Checked</span>;

export const PersonName = ({ person }: { person: Person }) => (
  <span className="person">{person.name}{person.is_checked && <Checked />}</span>
);

const initials = (name: string) => name.split(/\s+/).filter((w) => /^[\p{L}\p{N}]/u.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
/** The same person always gets the same colour. */
export const tone = (id: string) => [...id].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 997, 7) % 6;

export function Avatar({ person, size = 'm' }: { person: Pick<Person, 'id' | 'name' | 'avatar'>; size?: 's' | 'm' | 'l' | 'xl' }) {
  return person.avatar
    ? <img className={`avatar avatar-${size}`} src={photoUrl(person.avatar)} alt="" loading="lazy" />
    : <span className={`avatar avatar-${size} tone-${tone(person.id)}`} aria-hidden="true">{initials(person.name)}</span>;
}
