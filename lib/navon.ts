import 'server-only';
import Anthropic from '@anthropic-ai/sdk';
import { betaJSONSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/beta/json-schema';
import { ANSWER, RULES, readSearch, type Search, type Turn } from './navon-prompt';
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

/** The model never sees a listing, so what a seller writes can't steer it. Throws when there is no answer. */
export async function askModel(turns: Turn[]): Promise<{ text: string; search: Search | null; model: string }> {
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
