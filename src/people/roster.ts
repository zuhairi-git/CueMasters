// Who is a sculpture. The page reads this small list; the sculptures themselves (cast.ts) are only in the worker.
import type { Use } from './contract';

/** Raise it whenever a picture changes: every device then throws the old ones away and draws its own again. */
export const artVersion = 2;

/** Rivals by key ("premium-0"), members either in one tone ("member-7-tone-2") or in all of them ("member-7"), the robot and the globe. */
export const roster: readonly string[] = [
  ...['premium', 'arena', 'neon'].flatMap(world => [0, 1, 2, 3, 4].map(seat => world + '-' + seat)),
  ...Array.from({ length: 49 }, (_, member) => 'member-' + (member + 1)),
  'robot', 'globe',
];

export const inRoster = (list: readonly string[], key: string) => list.includes(key) || list.includes(key.replace(/-tone-\d+(?:-wear-(?:[2-9]|10))?$/, ''));
export const drawn = (key: string) => inRoster(roster, key);

export const rivalKey = (world: string, seat: number) => world + '-' + seat;

/** Names the person on a drawing, so that the page can find it and lay the sculpture in its place (page.ts). */
export const marked = (svg: string, key: string, use: Use, has = drawn) =>
  has(key) ? svg.replace('<svg ', `<svg data-person="${key}" data-use="${use}" `) : svg;
