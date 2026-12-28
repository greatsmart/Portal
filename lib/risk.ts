/** Warns the reader when a message asks for things scammers ask for. */
export function riskIn(text: string): string | null {
  const t = text.toLowerCase();
  if (/\b(otp|one[- ]?time (code|password)|verification code|bvn|atm pin|card pin|cvv|password)\b|\b(send|share|give|tell|need|what('| i)?s)\b[^.?!\n]{0,40}\b(code|pin|nin)\b/.test(t)) {
    return 'Never share a code, PIN, BVN or password. Portal and your bank will not ask for one in a chat.';
  }
  if (/\b(gift ?cards?|western union|bitcoin|btc|usdt|crypto)\b/.test(t)) {
    return 'Scammers like gift cards and crypto because the money can’t come back. Don’t pay this way.';
  }
  const pay = /\b(pay|payment|deposit|transfer|send (the )?money|commitment fee|inspection fee|part payment|half payment)\b/;
  const push = /\b(now|today|first|before|urgent|urgently|quick|fast|hold|reserve|secure|other people|someone else|another (person|buyer))\b/;
  if (/(?<!\d)\d{10}(?!\d)/.test(t.replace(/(?<=\d)[ -](?=\d)/g, '')) || (pay.test(t) && push.test(t))) {
    return 'Don’t pay until you have seen it yourself and checked the person. A real seller will wait.';
  }
  return null;
}
