/** Sends a small copy of the picture along a curve into the place where saved things live. It only shows what happened. */
export function flyToSaved(button: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !CSS.supports('offset-path', 'path("M0 0L1 1")')) return;
  const picture = button.closest('.card, .post, .reel, .two')?.querySelector<HTMLImageElement>('.card-top img, .gallery img, .post-photos img, .hero-photo img');
  const home = [...document.querySelectorAll<HTMLElement>('.tabbar a[href="/account"], .top .tool-me')].find((el) => el.offsetParent !== null || el.getClientRects().length > 0);
  if (!picture || !home) return;
  const from = picture.getBoundingClientRect();
  const to = home.getBoundingClientRect();
  const [x1, y1] = [from.left + from.width / 2, Math.min(Math.max(from.top + from.height / 2, 60), innerHeight - 60)];
  const [x2, y2] = [to.left + to.width / 2, to.top + to.height / 2];
  const copy = picture.cloneNode() as HTMLImageElement;
  copy.className = 'fly';
  copy.alt = '';
  copy.style.offsetPath = `path("M${x1} ${y1} Q${(x1 + x2) / 2 + (y2 > y1 ? 90 : -90)} ${Math.min(y1, y2) - 70} ${x2} ${y2}")`;
  document.body.append(copy);
  // It narrows as it goes in, like a sheet pulled through a small opening.
  copy.animate([
    { offsetDistance: '0%', transform: 'scale(1)', opacity: 1, borderRadius: '18px' },
    { offsetDistance: '55%', transform: 'scale(0.62, 0.7)', opacity: 1, borderRadius: '18px', offset: 0.55 },
    { offsetDistance: '100%', transform: 'scale(0.06, 0.3)', opacity: 0.4, borderRadius: '50%' },
  ], { duration: 620, easing: 'cubic-bezier(0.5, 0, 0.75, 0.6)' }).finished.finally(() => {
    copy.remove();
    home.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18, 0.86)' }, { transform: 'scale(0.94, 1.08)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
  });
}
