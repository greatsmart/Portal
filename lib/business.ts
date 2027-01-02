/**
 * Who runs Portal. Fill these in before launch: the law expects them, and people should know who they deal with.
 * While one is null, the site says it is still to be added. Never fill in a guess.
 */
export const BUSINESS: { name: string | null; number: string | null; address: string | null; email: string | null; phone: string | null } = {
  name: null, number: null, address: null, email: null, phone: null,
};
export const UPDATED = '1 January 2027';
/** What the business plan costs each month, in naira. Null until the owner sets it. */
export const PLAN_PRICE: number | null = null;

/** Every company that receives data from Portal. Add a line here before connecting a new one. */
export const SERVICES: { name: string; where: string; what: string; why: string }[] = [
  { name: 'Vercel', where: 'United States', what: 'Your internet address, browser and the pages you ask for', why: 'Runs the website' },
  { name: 'Supabase', where: 'Chosen at launch', what: 'Your account, posts, photos, videos, messages and identity check', why: 'Stores what you put on Portal and handles sign-in' },
  { name: 'PostHog', where: 'United States', what: 'Survey answers. If you tap Accept, the pages you open and a random number for your browser', why: 'Counts visits and answers' },
  { name: 'Anthropic', where: 'United States', what: 'What you write to Navon', why: 'Answers as Navon, the AI search helper' },
  { name: 'Railway', where: 'United States', what: 'What you and Navon write, if you leave “Keep this chat to train Navon” on', why: 'Stores Navon’s training chats for our owner' },
  { name: 'Resend', where: 'United States', what: 'Your email address and the emails we send you', why: 'Delivers our emails' },
  { name: 'Twilio', where: 'United States', what: 'Your mobile number, when you confirm it', why: 'Tells a real SIM card from an internet number' },
  { name: 'Termii', where: 'Nigeria', what: 'Your mobile number and the code, when you confirm it', why: 'Texts you the code' },
  { name: 'Have I Been Pwned', where: 'Australia', what: 'Five characters from a scrambled copy of a new password, never the password', why: 'Warns you if a password has leaked' },
];
