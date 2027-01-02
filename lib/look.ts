/** How this person likes the site to look. Kept in a small cookie so the page arrives in the right colours. */
export const LOOK = 'portal_look';
/** Older cookies kept a colour for a year after one tap on the moon. Only the text size is taken from those. */
const KIND = '2';
export const writeLook = (look: Look) => `${look.theme}.${look.text}.${KIND}`;
export type Look = { theme: 'auto' | 'light' | 'dark'; text: 'normal' | 'large' | 'huge' };
export const readLook = (value = ''): Look => {
  const [theme, text, kind] = value.split('.');
  return { theme: kind === KIND && (theme === 'light' || theme === 'dark') ? theme : 'auto', text: text === 'large' || text === 'huge' ? text : 'normal' };
};
/** Set when somebody closes the message at the top of the preview. It goes when they close the browser. */
export const PREVIEW = 'portal_preview';
