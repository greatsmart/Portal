/** How this person likes the site to look. Kept in a small cookie so the page arrives in the right colours. */
export const LOOK = 'portal_look';
export type Look = { theme: 'auto' | 'light' | 'dark'; text: 'normal' | 'large' | 'huge' };
export const readLook = (value = ''): Look => {
  const [theme, text] = value.split('.');
  return { theme: theme === 'light' || theme === 'dark' ? theme : 'auto', text: text === 'large' || text === 'huge' ? text : 'normal' };
};
/** Set when somebody closes the message at the top of the preview. It goes when they close the browser. */
export const PREVIEW = 'portal_preview';
