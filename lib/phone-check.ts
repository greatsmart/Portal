import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/max';

/** Checks a number with Google's phone number rules. Gives it back as +234…, or says why not. */
export function readPhone(input: string, country: string | null, allowed: string[]): { phone: string } | { no: 'wrong' | 'not_mobile' | 'country' } {
  const found = parsePhoneNumberFromString(input.trim().replace(/^00/, '+'), (country ?? undefined) as CountryCode | undefined);
  if (!found?.isValid()) return { no: 'wrong' };
  // Some countries, like the United States, number mobiles and house phones the same way.
  if (!['MOBILE', 'FIXED_LINE_OR_MOBILE'].includes(found.getType() ?? '')) return { no: 'not_mobile' };
  if (!found.country || !allowed.includes(found.country)) return { no: 'country' };
  return { phone: found.number };
}
