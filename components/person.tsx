import { photoUrl } from '@/lib/supabase/config';
import type { Person } from '@/lib/types';
import { Icon } from './icons';

export const Checked = () => (
  <span className="checked">
    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M12 1.500 3.500 4.800v6.400c0 5.300 3.500 9.300 8.500 11.300 5-2 8.500-6 8.500-11.300V4.800z" /><path className="checked-tick" d="m8 11.800 2.900 2.900L16.200 9" /></svg>Checked
  </span>
);

/** Said where there is no badge, so nobody has to notice that something is missing. */
export const NotChecked = ({ isNew = false }: { isNew?: boolean }) => <span className="unchecked">{isNew ? 'New seller, not checked yet' : 'Not checked yet'}</span>;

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
