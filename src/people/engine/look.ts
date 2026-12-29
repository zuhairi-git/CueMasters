import type { Point } from '../types';
import { clamp, unit, dot } from './clay';

const top = unit([-.25, 1, .35]), lens = unit([.15, .1, 1]);
/** The studio: a big soft lamp high on the viewer's left, a pale room, a warm floor, two lamps behind. */
export const studio = {
  key: { d: [-.55, .75, .95], size: .32, c: [1.2, 1.1, .98] },
  room: (d: Point) => {
    const u = clamp(dot(d, top) * .5 + .5), f = clamp(dot(d, lens)), g = clamp(-d[1]);
    return [.12 + .3 * u * u + .34 * f * f + .1 * g, .125 + .31 * u * u + .33 * f * f + .055 * g, .14 + .34 * u * u + .33 * f * f + .04 * g];
  },
  rims: [{ d: [-1, .45, -.75], c: [1.5, 1.55, 1.7] }, { d: [1, .35, -.6], c: [2, 1.8, 1.55] }],
};
