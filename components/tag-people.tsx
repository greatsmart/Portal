'use client';

import { useEffect, useState } from 'react';
import { searchPeople } from '@/app/actions';
import type { Person } from '@/lib/types';
import { Avatar } from './person';

/** Shows people to pick from while someone is typing an @name at the end of their text. */
export function TagPeople({ text, onPick }: { text: string; onPick: (text: string) => void }) {
  const typed = text.match(/(?:^|\s)@([\p{L}\p{N}-]{2,30})$/u)?.[1];
  const [found, setFound] = useState<{ q: string; people: Person[] }>({ q: '', people: [] });

  useEffect(() => {
    if (!typed) return;
    let here = true;
    const wait = setTimeout(() => {
      searchPeople(typed).then((people) => { if (here) setFound({ q: typed, people }); }, () => {});
    }, 200);
    return () => { here = false; clearTimeout(wait); };
  }, [typed]);

  if (!typed || !found.people.length || !typed.toLowerCase().startsWith(found.q.toLowerCase().slice(0, 2))) return null;
  if (found.people.length === 1 && found.people[0].handle === typed.toLowerCase()) return null;
  return (
    <ul className="tag-people" aria-label="People you can tag">
      {found.people.map((p) => (
        <li key={p.id}>
          <button type="button" onClick={() => onPick(`${text.slice(0, -typed.length)}${p.handle} `)}>
            <Avatar person={p} size="s" /><span>{p.name}<small>@{p.handle}</small></span>
          </button>
        </li>
      ))}
    </ul>
  );
}
