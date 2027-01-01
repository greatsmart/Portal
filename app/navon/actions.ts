'use server';

import { after } from 'next/server';
import { CATEGORIES, factsText, priceText, type Category } from '@/lib/catalog';
import { findListings, me as myProfile } from '@/lib/data';
import { currencyOf } from '@/lib/places';
import { answer, navonOn, takeQuestion } from '@/lib/navon';
import { readTurns, searchPath, searchText } from '@/lib/navon-prompt';
import { saveExchange } from '@/lib/navon-training';
import { photoUrl } from '@/lib/supabase/config';
import { myId } from '@/lib/supabase/server';

export type Found = { id: string; title: string; price: string; about: string; category: Category; photo: string | null; checked: boolean; seller: { id: string; name: string } };
export type Said = { text: string; looked?: string; close?: boolean; found?: Found[]; more?: string; tip?: string } | { error: string };

const PROBLEMS = {
  mine: 'You have asked Navon 20 questions today, which is the most in a day. The search on Explore still works.',
  site: 'Navon has answered all it can today. The search on Explore still works.',
  failed: 'Navon is away right now. The search on Explore still works.',
};

export async function askNavon(raw: unknown, keep: boolean): Promise<Said> {
  if (!navonOn()) return { error: PROBLEMS.failed };
  const me = await myId();
  if (!me) return { error: 'Your session has ended. Sign in again, then retry.' };
  const turns = readTurns(raw);
  if (!turns) return { error: 'Write a question of up to 600 characters.' };
  const allowed = await takeQuestion();
  if (allowed !== 'ok') return { error: PROBLEMS[allowed] };
  try {
    const { text, search, model } = await answer(turns);
    if (keep === true && model) after(() => saveExchange(me, turns.at(-1)!.text, text, model));
    if (!search) return { text };
    // Someone who gives only a number means the money they use at home.
    const asked = { ...search, currency: search.currency ?? currencyOf(search.country ?? (await myProfile())?.country) ?? 'NGN' };
    let shown = asked;
    let result = await findListings(shown, 4);
    // Sellers word their titles differently, so try once without the words.
    if (!result.items.length && search.q && (search.categories || search.country)) {
      shown = { ...asked, q: undefined };
      result = await findListings(shown, 4);
    }
    return {
      text, looked: searchText(shown), close: shown !== asked && result.items.length > 0,
      tip: result.items[0] && CATEGORIES[result.items[0].category].advice,
      more: result.more ? searchPath(shown) : undefined,
      found: result.items.map((l) => ({
        id: l.id, title: l.title, price: priceText(l.price, l.price_unit, l.currency), category: l.category,
        about: [l.remote ? 'Online' : l.area || l.city, ...factsText(l).slice(0, 2)].join(' · '), checked: l.seller.is_checked, seller: { id: l.seller.id, name: l.seller.name }, photo: l.photos[0] ? photoUrl(l.photos[0]) : null,
      })),
    };
  } catch (error) {
    console.error('Navon', (error as Error).name, (error as { status?: number }).status ?? (error as Error).message.slice(0, 80));
    return { error: 'Navon couldn’t answer that. Try again in a moment, or use the search on Explore.' };
  }
}
