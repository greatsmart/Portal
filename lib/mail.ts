import 'server-only';

export const mailOn = () => Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM && process.env.CRON_SECRET && process.env.SUPABASE_SECRET_KEY);

const safe = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export type Mail = { to: string; subject: string; lines: { text: string; link?: string }[]; stop: string; stopNow: string };

/** Sends one plain email. Returns false when it wasn't accepted. */
export async function send({ to, subject, lines, stop, stopNow }: Mail): Promise<boolean> {
  const text = [...lines.map((l) => (l.link ? `${l.text}\n${l.link}` : l.text)), `Stop these emails: ${stop}`].join('\n\n');
  const html = `<div style="font:16px/1.5 sans-serif;color:#0d1b2a;max-width:36rem">${lines.map((l) => `<p>${l.link ? `<a href="${safe(l.link)}">${safe(l.text)}</a>` : safe(l.text)}</p>`).join('')}<p style="font-size:13px"><a href="${safe(stop)}">Stop these emails</a></p></div>`;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST', signal: AbortSignal.timeout(10_000),
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.MAIL_FROM, to: [to], subject, text, html,
      // Gives mail apps their own one-tap “Unsubscribe” button.
      headers: { 'List-Unsubscribe': `<${stopNow}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    }),
  }).catch(() => null);
  if (!response?.ok) console.error('email not accepted', response?.status ?? 'no answer');
  return Boolean(response?.ok);
}
