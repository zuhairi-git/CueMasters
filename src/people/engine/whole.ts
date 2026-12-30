// What a person has below the chest: the trunk down to a hem, whole arms, legs. Only used while `detail.whole` is set.
import type { Field, Person, Point } from '../types';
import type { Whole } from './clay';
import { hypot, max, min, sqrt, clamp, curve, ell, limb, su, sym } from './clay';

/** Heights that are the same for everybody, from the chin: where trousers sit, where the legs part, the ankle and the floor. */
export const WAIST = -1.3, FORK = -1.86, ANKLE = -3.36, FLOOR = -3.62;
/** How low a hand hangs, from the shoulders. */
export const WRIST = 1.4;

/** The bones of an arm that hangs, from the shoulder to the wrist: [x, y, z, radius]. */
export const armBones = ({ body: { w, y = -.4 } }: Person): Point[] => [
  [w - .015, y - .12, -.09, .142], [w + .045, y - .45, -.09, .124], [w + .1, y - .85, -.06, .106], [w + .125, y - 1.15, .0, .09], [w + .13, y - WRIST, .05, .078],
  [w + .13, y - WRIST - .12, .065, .074]
];
/** The middle of the arm at a height: [x, z]. */
export const armOf = (S: Person) => {
  const L = armBones(S).slice().reverse(), x = curve(L.map(p => [p[1], p[0]])), z = curve(L.map(p => [p[1], p[2]]));
  return (h: number): Point => [x(h), z(h)];
};
/** Half the width and the depth of the trunk at a height. */
export const girth = ({ body: { w, y = -.4, chest = .29 } }: Person, { waist, hips }: Pick<Whole, 'waist' | 'hips'>) => {
  const rows: Point[] = [
    [-3.6, w * .84 * hips, chest * 1.2], [-2.6, w * .8 * hips, chest * 1.08], [-1.68, w * .73 * hips, chest * .96], [WAIST + .08, w * .7 * waist, chest * .86], [y - .55, w * .8, chest * .96],
    [y - .3, w * .84, chest * .9]
  ];
  return { x: curve(rows.map(([h, a]) => [h, a])), z: curve(rows.map(([h, , b]) => [h, b])) };
};
/** A column as wide as `girth`, from one height to another. Its shape is that of a body, not of a barrel: a little square. */
export const column = (S: Person, W: Pick<Whole, 'waist' | 'hips'>, low: () => number, high: number): Field => {
  const g = girth(S, W);
  return (x, y, z) => {
    const h = clamp(y, -3.6, high), a = g.x(h), b = g.z(h), u = x / a, v = (z + .03) / b, k = sqrt(u * u + v * v), q = hypot(u / a, v / b);
    const d = q < 1e-6 ? -min(a, b) : max(-min(a, b), k * (k - 1) / q);
    return max(d, low() - y, y - high);
  };
};
/** Shoulders, trunk and arms under the clothes, cut off where the garment in hand ends: `W` is read each time, because it changes from one to the next. */
export function trunk(S: Person, W: Whole): Field {
  const { w, y = -.4, d = .16, chest = .29 } = S.body, arms = sym(limb(armBones(S)));
  const top = su(.16, limb([
    [-w, y - .07, -.1, d * .86], [-w * .55, y, -.1, d * .92], [0, y + .02, -.1, d], [w * .55, y, -.1, d * .92], [w, y - .07, -.1, d * .86]
  ]), ell([0, y - .42, -.02], [w * .86, .46, chest]), [.12, sym(limb([[w * .16, y + .24, -.13, .06], [w * .5, y + .09, -.12, .07]]))]);
  const below = column(S, W, () => W.hem, y - .3), chestCut: Field = (a, b, c) => max(top(a, b, c), W.hem - b), sleeve: Field = (a, b, c) => max(arms(a, b, c), W.cuff - b);
  return su(.12, chestCut, [.2, below], [.1, sleeve]);
}
