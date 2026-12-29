import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { betaJSONSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/beta/json-schema';
import { ANSWER, RULES, readSearch, type Search, type Turn } from './navon-prompt';
import { simpleAnswer } from './navon-simple';
import { isLive } from './supabase/config';
import { db } from './supabase/server';

export const navonOn = () => Boolean(process.env.ANTHROPIC_API_KEY);

// The preview has no database to count in, so each running server counts for itself.
const PREVIEW_DAILY = 100;
let preview = { day: '', used: 0 };

/** Takes one question from today's allowance, before anything is spent. */
export async function takeQuestion(): Promise<'ok' | 'mine' | 'site' | 'failed'> {
  if (!isLive) {
    const day = new Date().toISOString().slice(0, 10);
    if (preview.day !== day) preview = { day, used: 0 };
    return ++preview.used > PREVIEW_DAILY ? 'site' : 'ok';
  }
  const { data, error } = await (await db()).rpc('ask_navon');
  if (error) console.error('ask_navon', error.code, error.message);
  return data === 'ok' || data === 'mine' || data === 'site' ? data : 'failed';
}

let client: Anthropic | undefined;
let restUntil = 0;

export type Reply = { text: string; search: Search | null; model: string | null };

/** Asks the AI, and matches plain words instead when the AI can't answer. `model` is null for a plain match. */
export async function answer(turns: Turn[]): Promise<Reply> {
  if (Date.now() < restUntil) return { ...simpleAnswer(turns), model: null };
  try {
    return await askModel(turns);
  } catch (error) {
    const status = (error as { status?: number }).status;
    console.error('Navon', (error as Error).name, status ?? '', (error as Error).message.slice(0, 160));
    // No credit, a bad key or a limit won't fix itself in a second, so don't make the next people wait for it.
    if (status && status >= 400 && status < 500) restUntil = Date.now() + 5 * 60_000;
    return { ...simpleAnswer(turns), model: null };
  }
}

/** The model never sees a listing, so what a seller writes can't steer it. Throws when there is no answer. */
async function askModel(turns: Turn[]): Promise<{ text: string; search: Search | null; model: string }> {
  client ??= new Anthropic({ maxRetries: 1, timeout: 25_000 });
  const response = await client.beta.messages.parse({
    model: process.env.AI_MODEL || 'claude-opus-5-6',
    max_tokens: 4000,
    // If the model declines a harmless question by mistake, another model answers it.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    cache_control: { type: 'ephemeral' },
    system: RULES,
    messages: turns.map((t) => ({ role: t.who === 'you' ? 'user' as const : 'assistant' as const, content: t.text })),
    output_config: { effort: 'low', format: betaJSONSchemaOutputFormat(ANSWER) },
  });
  const text = response.parsed_output?.reply?.trim();
  if (response.stop_reason !== 'end_turn' || !text) throw new Error(`no answer: ${response.stop_reason}`);
  return { text, search: readSearch(response.parsed_output!.search), model: response.model };
}
