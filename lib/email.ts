/** One form for each inbox: small letters, and for Gmail no dots and nothing after a plus. The database has the same rule. */
export function plainEmail(input: string): string {
  const email = input.trim().toLowerCase();
  const at = email.lastIndexOf('@');
  const name = email.slice(0, at), host = email.slice(at + 1);
  return at > 0 && (host === 'gmail.com' || host === 'googlemail.com') ? `${name.split('+')[0].replaceAll('.', '')}@gmail.com` : email;
}
