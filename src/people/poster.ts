// The Showdown poster: who meets on it, and where they stand. The page and the worker both read this.
import type { Experience } from '../experience';
import type { Point } from './types';

/** The two rivals of each world, on the left and on the right, by seat. */
export const bouts: Record<Experience, readonly number[]> = { premium: [1, 4], cartoon: [2, 4], neon: [0, 3], arena: [1, 4] };
/** Whether a rival of the poster, by key, stands on the left (0) or on the right (1). */
export const sideOf = (key: string) => { const [world, seat] = key.split('-'); return bouts[world as Experience].indexOf(+seat); };
export const poster = { width: 640, height: 300 };
/** Where the cues cross, and each of them from its foot to its tip. */
export const clash = [420, 128], cues: Point[][] = [[[318, 296], [474, 28]], [[522, 296], [366, 28]]];
/** The size of whoever stands on a mode card, in the units of its scene (mode-art.ts). */
export const standing = { width: 180, height: 150 };
/** The size of a rival's picture, and the left edge of each. Their feet are behind the table. */
export const figure = { width: 300, height: 250, left: [180, 348] };
