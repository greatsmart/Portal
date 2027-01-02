/** Places a post can come from. Nothing else may be linked, and the server never opens an address that a visitor made up. */
const SITES: Record<string, RegExp> = {
  TikTok: /(^|\.)tiktok\.com$/, Instagram: /(^|\.)instagram\.com$/, X: /(^|\.)(x|twitter)\.com$/, Facebook: /(^|\.)(facebook\.com|fb\.watch)$/, YouTube: /(^|\.)(youtube\.com|youtu\.be)$/,
};
/** The same shape as the rule in the database. */
const SHAPE = /^https:\/\/(www\.|vm\.|vt\.|m\.)?(tiktok\.com|instagram\.com|x\.com|twitter\.com|facebook\.com|fb\.watch|youtube\.com|youtu\.be)\/[A-Za-z0-9@._~/?=&%+-]+$/;

/** Finds a link to a known site in anything people paste or share, without the tracking part. */
export function socialLink(input: string): { url: string; site: string } | null {
  const found = input.match(/https?:\/\/[^\s"'<>]+/)?.[0] ?? (/^[\w.]+\.\w+\/\S+$/.test(input.trim()) ? `https://${input.trim()}` : '');
  if (!found || !URL.canParse(found)) return null;
  const url = new URL(found);
  url.protocol = 'https:';
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) if (!['v', 'story_fbid', 'id'].includes(key)) url.searchParams.delete(key);
  const site = Object.keys(SITES).find((name) => SITES[name].test(url.hostname));
  return site && url.href.length <= 300 && SHAPE.test(url.href) ? { url: url.href, site } : null;
}
export const siteOf = (url: string) => socialLink(url)?.site ?? 'Another site';

/** The addresses where these sites answer questions about a public link, free and without a key. Instagram and Facebook have none. */
const ASK: Record<string, string> = { TikTok: 'https://www.tiktok.com/oembed?url=', YouTube: 'https://www.youtube.com/oembed?format=json&url=', X: 'https://publish.x.com/oembed?omit_script=1&url=' };

/** The words that go with a public post, when its site shares them. */
export async function wordsOf(link: { url: string; site: string }): Promise<string> {
  const ask = ASK[link.site];
  if (!ask) return '';
  const answer = await fetch(ask + encodeURIComponent(link.url), { signal: AbortSignal.timeout(6000), redirect: 'follow' }).catch(() => null);
  const found = answer?.ok ? await answer.json().catch(() => null) as { title?: string; html?: string } | null : null;
  const inside = link.site === 'X' ? found?.html?.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1]?.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '') : found?.title;
  return (inside ?? '').replace(/&(amp|lt|gt|quot|#39);/g, (_, c) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[c as string]!).trim().slice(0, 1000);
}
