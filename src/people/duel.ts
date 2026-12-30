// The rivals as they stand on the Showdown poster: turned to each other over the table, a cue in the hand and the light
// of the clash on their faces. Who they are does not change: only the pose, the lamps and what they hold.
import type { Add, Item, Made, Material, Mesh, Person, Point } from './types';
import { cos, sin, hypot, lin, sheet } from './engine/clay';
import { studio } from './engine/look';
import { grip } from './kit/clothes';
import type { Wearer } from './kit/fabric';
import { cues, figure, sideOf } from './poster';

type Hand = Omit<Parameters<typeof grip>[1], 'at' | 'side' | 'lean' | 'top'>;
interface Stand { turn: number; nod: number; hand: Hand; spark: string; hall: string }

/** How far the camera is, as in render.ts. */
const far = 6.5;
/** How far before the body the cue is held, and how far up. */
const deep = .5, hold = .39;
/** Things made upright round `c`, leant to the side by `a` and turned back by the body's own turn, which is still to come. */
const leant = (put: (item: Item) => void, c: Point, a: number, body: number): Add => {
  const ca = cos(a), sa = sin(a), cb = cos(body), sb = sin(body);
  const spin = (A: Float32Array, [x0, y0]: Point) => {
    const B = new Float32Array(A.length);
    for (let i = 0; i < A.length; i += 3) {
      const x = A[i] - x0, y = A[i + 1] - y0, X = x * ca + y * sa + x0, z = A[i + 2];
      B[i] = X * cb - z * sb; B[i + 1] = y * ca - x * sa + y0; B[i + 2] = X * sb + z * cb;
    }
    return B;
  };
  return (m: Mesh, mat: Material) => {
    const { paint } = mat;
    put({ ...m, p: spin(m.p, c), n: spin(m.n, [0, 0]), mat: paint ? { ...mat, paint: (s, col) => {
      const { x, y, z } = s, X = x * cb + z * sb - c[0], Y = y - c[1];
      s.x = X * ca - Y * sa + c[0]; s.y = Y * ca + X * sa + c[1]; s.z = z * cb - x * sb;
      paint(s, col);
      s.x = x; s.y = y; s.z = z;
    } } : mat } as Item);
  };
};

/** What is behind the teeth, wider than the mouth: from the side one would look past them, and out at the back of the head. */
const gorge = ({ mouth: { x = 0, y, w }, zf }: Made) => sheet(12, 6, (u, v) => {
  const px = x + (u * 2 - 1) * w * 1.35, py = y + (v * 2 - 1) * w * .7;
  return [px, py, zf(px, py) - .056];
});

/** Everyone on a poster: how far they turn and nod, what the hand looks like, and the light of the clash and of the hall behind them. */
const stands: Record<string, Stand> = {
  'premium-1': { turn: .42, nod: .03, hand: { sleeve: '#2b2850', size: .9 }, spark: '#ffd9a0', hall: '#5fb4e0' },
  'premium-4': { turn: .42, nod: .05, hand: { sleeve: '#4a1838', size: .95 }, spark: '#ffd9a0', hall: '#ff9a4a' },
  'arena-1': { turn: .36, nod: .02, hand: { sleeve: '#1d5fa8', size: .95 }, spark: '#cfe0ff', hall: '#4f9cff' },
  'arena-4': { turn: .36, nod: .03, hand: { sleeve: '#4a3c90', size: .98 }, spark: '#cfe0ff', hall: '#a080ff' },
  'neon-0': { turn: .44, nod: .04, hand: { sleeve: '#2c3364', size: .88, light: '#d987b4' }, spark: '#cfe8f6', hall: '#d987b4' },
  'neon-3': { turn: .36, nod: .05, hand: { sleeve: '#3d2f70', light: '#6fc4d6', glove: '#3a4070', leather: { gloss: .1 }, blush: .8 }, spark: '#cfe8f6', hall: '#6fc4d6' },
};

/** The person S of `key` as they stand on a mode card of the lobby: a member on the left, the robot or the globe on the right,
    turned to each other and a little to the viewer. A rival is on no card. */
export function carded(S: Person, key: string): Person | undefined {
  const you = key.startsWith('member-'); if (!you && key !== 'robot' && key !== 'globe') return undefined;
  const q = you ? 1 : -1, lamp = (c: string, k: number) => lin(c).map(v => v * k);
  return {
    ...S, view: { cx: 0, cy: .38, side: 2.46 }, pose: key === 'globe' ? {} : { ...S.pose, yaw: .3 * q, roll: .035 * q, pitch: .02, body: .2 * q },
    eye: { ...S.eye, look: [.03 * q, 0] }, // and nobody holds a cue: theirs leans on the table
    look: { ...studio, key: { ...studio.key, d: [.5 * q, .8, .95] }, rims: [{ d: [q, .4, -.65], c: lamp('#ffd9a0', 3) }, { d: [-q, .45, -.75], c: lamp(you ? '#ffb070' : '#7fc4f0', 2.6) }] },
    dress(add, head, me) { S.dress?.((m, mat) => { if (!mat.prop && !mat.held) add(m, mat); }, head, me); },
    after(this: Made, items: Item[]) {
      S.after?.call(this, items);
      if (you && !S.mask) items.push({ ...gorge(this), mat: { c: lin('#4a0f12'), gloss: .05, bare: .5, twoSided: true, noShadow: true }, head: true } as Item);
    },
  };
}

/** The person S of `key` as they stand on the poster, or nobody. */
export function facing(S: Person, key: string): Person | undefined {
  const stand = Object.prototype.hasOwnProperty.call(stands, key) ? stands[key] : undefined;
  if (!stand) return undefined;
  const side = sideOf(key), q = side ? -1 : 1, { turn, nod, hand, spark, hall } = stand, lamp = (c: string, k: number) => lin(c).map(v => v * k);
  const pose = { ...S.pose, yaw: turn * q, roll: .05 * q, pitch: nod, body: .3 * q }, view = { cx: .25 * q, cy: .3, side: 2.25 };
  const unit = view.side * (far - deep) / far / figure.width;
  /** A place on the poster as one before the chest, `deep` towards the viewer. */
  const at = ([x, y]: Point) => [view.cx + (x - figure.left[side] - figure.width / 2) * unit, view.cy + (figure.height / 2 - y) * unit];
  const foot = at(cues[side][0]), tip = at(cues[side][1]), long = hypot(tip[0] - foot[0], tip[1] - foot[1]);
  const c = [foot[0] + (tip[0] - foot[0]) * hold, foot[1] + (tip[1] - foot[1]) * hold - (pose.lift ?? 0), deep], top = c[1] + long * (1 - hold);
  // The cue leans a little in the hand already.
  const lean = Math.atan2(tip[0] - foot[0], tip[1] - foot[1]) - q * Math.atan2(.115, top + 1.15);
  return {
    ...S, pose, view, eye: { ...S.eye, look: [.03 * q, 0] },
    look: { ...studio, key: { ...studio.key, d: [.55 * q, .75, .95] }, rims: [{ d: [q, .4, -.65], c: lamp(spark, 4) }, { d: [-q, .45, -.75], c: lamp(hall, 3.6) }] },
    dress(add, head, me) { S.dress?.((m, mat) => { if (!mat.prop) add(m, mat); }, head, me); },
    after(this: Made, items: Item[]) {
      S.after?.call(this, items);
      if (!S.mask) items.push({ ...gorge(this), mat: { c: lin('#4a0f12'), gloss: .05, bare: .5, twoSided: true, noShadow: true }, head: true } as Item);
      const put = leant(item => items.push(item), c, lean, pose.body ?? 0);
      grip({ S, add: put } as Wearer, { ...hand, at: [q * c[0], c[1], c[2]], side: -q, top });
    },
  };
}
