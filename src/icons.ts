// Markup for the artwork kept in the sprite at the top of index.html.
// Icons are single-colour glyphs that take the text colour; art pieces are full-colour illustrations.
const svg = (kind: 'ico' | 'art', id: string, viewBox: string, extra: string) =>
  `<svg class="${kind}${extra ? ' ' + extra : ''}" viewBox="${viewBox}" aria-hidden="true" focusable="false"><use href="#${id}"/></svg>`;

export const icon = (name: string, extra = '') => svg('ico', 'i-' + name, '0 0 24 24', extra);
export const art = (name: string, viewBox = '0 0 24 24', extra = '') => svg('art', 'a-' + name, viewBox, extra);
/** One of the three stars a challenge can earn: struck in gold when earned, an empty setting when not. */
export const star = (earned: boolean) => art(earned ? 'star' : 'star-off', '0 0 24 24', earned ? 'star earned' : 'star');
