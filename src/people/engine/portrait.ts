// A person as pictures: sculpted and lit once, then shown in every use and every skin tone.
import type { Picture, Preset, Sculpture, Use } from '../contract';
import type { Backdrop, Frame, Item, Items, Look, Made, Mesh, Person, Point } from '../types';
import type { Tape, View, Whole } from './clay';
import type { Light, Shot } from './render';
import { step, curve, detail, tape, OtherPerson, shaped } from './clay';
import { person, rehead } from './figure';
import { studio } from './look';
import { roomLight, lampMaps, draw } from './render';
import { warmUp } from './warm';

export type Level = Light & { q: number; net: number; roll: number; rows: number; comb?: number; ss: number; plain: number };
/** A head and what else is drawn with it, lit; `tape` is what the kernel worked out for it. */
interface Shown { S: Made; tape: Tape; items: Items }
/** One person made: `S0` as given, `S` as worked on, and the head for the small circle once somebody asked for it. */
export interface Clay extends Shown { S0: Person; level: Level; view: View; like?: Clay; face?: Shown; ms?: number[] }

/** How a person is made. q: detail of things in general, net and roll: of the distance fields and of rolls (combed lines need theirs more than
    anything else); dirs, size, cell: directions, depth map and coarseness of the light of the room; shadow, lamps, soft, rim, grain: of the lamps;
    ss, plain: samples to a pixel, and how alike pixels must be to do with one. */
export const presets: Record<Preset, Level> = {
  fine: { q: 1, net: .95, roll: 1, rows: 1, dirs: 48, size: 192, cell: .03, shadow: 512, lamps: 7, soft: 2, rim: 384, grain: .007, ss: 2, plain: 4 },
  quick: {
    q: .62, net: .61, roll: 1, rows: 1, comb: .75, dirs: 18, rounds: 2, size: 112, cell: .05, shadow: 320, lamps: 4, soft: 1, rim: 352, grain: .012, ss: 2,
    plain: 6
  },
};
/** A face for a scoreboard: only the head, with a little more eye, lash and smile, so that it still speaks at 48 px. */
export const tight = (S: Made): Made => ({
  ...S, small: true, tall: 1, view: S.crop ?? S.view, eye: { ...S.eye, r: S.eye.r * 1.1, lash: S.eye.lash * 1.4, glint: 1.3 },
  mouth: {
    ...S.mouth,
    lo: S.mouth.lo.map(([a, b]) => [a, b - (S.mouth.up[S.mouth.up.length >> 1][1] - S.mouth.lo[S.mouth.lo.length >> 1][1] > .012 ? .012 : 0) * (1 - a * a)])
  }
});
const lampsOf = (S: Person): Look => S.look ?? studio;

/** Runs `make` at a level of detail, with the tape recording (1) or playing (2), and leaves the kernel as it was. */
function at<T>(level: Level, view: View, mode: number, t: Tape, make: () => T, whole: Whole | null = null): T {
  const was = { ...detail };
  Object.assign(detail, {
    q: level.q, net: level.net, roll: level.roll, rows: level.rows, comb: level.comb ?? 0, view, whole
  });
  Object.assign(tape, { mode, deep: 0, at: 0, kinds: t.kinds, values: t.values });
  try {
    const v = make();
    if (mode === 2 && tape.at !== t.kinds.length) throw new OtherPerson('end');
    return v;
  } finally { Object.assign(detail, was); Object.assign(tape, { mode: 0, deep: 0, kinds: [], values: [] }); }
}
const blank = (): Tape => ({ kinds: [], values: [] });
/** What of a person any use of it can show, with room for the pose. */
function sight(S: Person): View {
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  const frames: [Frame, number][] = [[S.view, S.tall ?? 1], [tallView(S), 7 / 6], [S.crop ?? S.view, 1], [squareView(S), 1]];
  for (const [v, tall] of frames) {
    x0 = Math.min(x0, v.cx - v.side / 2);
    x1 = Math.max(x1, v.cx + v.side / 2);
    y0 = Math.min(y0, v.cy - v.side * tall / 2);
    y1 = Math.max(y1, v.cy + v.side * tall / 2);
  }
  return { x0: x0 - .12, x1: x1 + .12, y0: y0 - .12, y1: y1 + .12 };
}
const tallView = (S: Person): Frame => (S.tall ?? 1) > 1 ? S.view : { ...S.view, cy: S.view.cy - S.view.side / 12 };
/** The same top edge, and as wide: what a square shows of a tall picture. */
const squareView = ({ square, view, tall = 1 }: Person): Frame => square ?? (tall > 1 ? { ...view, cy: view.cy + view.side * (tall - 1) / 2 } : view);

/** Whether two people differ in nothing but colours, so that one can wear the other's shape. */
const tints = new Set(['blushK', 'noseK', 'lipK', 'lidK', 'lipGloss', 'greyK', 'deep', 'shut', 'through', 'small']);
const isObject = (a: unknown): a is Record<string, unknown> => !!a && typeof a === 'object';
const alike = (a: unknown, b: unknown, key = ''): boolean =>
  a === b || tints.has(key) || typeof a === 'string' && typeof b === 'string' && a[0] === '#' && b[0] === '#'
  || isObject(a) && isObject(b) && [...new Set([...Object.keys(a), ...Object.keys(b)])].every(k => alike(a[k], b[k], k));

/** A person of clay under the lamps. `like` is one made before: of the same shape, it lends all of it. */
export function sculpt(S0: Person, level: Level, like?: Clay): Clay {
  const S = { ...S0 } as Made, t0 = performance.now(), view = S.whole ? stage : sight(S), whole = S.whole ? { ...S.whole } : null; S.shut = 0; warmUp();
  if (like && like.level === level && alike(like.S0, S0)) try {
    const items = at(level, view, 2, like.tape, () => person(S, undefined, false), whole);
    if (items.length === like.items.length && items.every((i, k) => i.t.length === like.items[k].t.length))
      return { S0, S, level, view, tape: like.tape, items: dress(items, like.items), like };
  } catch (e) { if (!(e instanceof OtherPerson)) throw e; }
  const tape = blank(), items = at(level, view, 1, tape, () => person(S, whole ? .015 : undefined), whole), t1 = performance.now(); if (whole) fit(items);
  roomLight(items, lampsOf(S), level); const t2 = performance.now(); lampMaps(items, lampsOf(S), level); for (const i of items) i.occ = null;
  return { S0, S, level, view, tape, items, ms: [t1 - t0, t2 - t1, performance.now() - t2] };
}
/** All that a figure can take up. It is made smaller once it stands, so that it fits into the room that the light was made for. */
const stage: View = { x0: -1.5, x1: 1.5, y0: -3.75, y1: 1.75 }, small = .6, middle = -1.13;
const fit = (items: Items) => { for (const { P } of items) for (let i = 0; i < P.length; i += 3) { P[i] *= small; P[i + 1] = (P[i + 1] - middle) * small + .2; P[i + 2] *= small; } };
/** New materials on lit clay. */
const dress = (fresh: Items, items: Items): Items => Object.assign(fresh.map((i, k) => ({ ...items[k], mat: i.mat })), {
  own: items.own, maps: items.maps, lids: (shut: number) => {
    const L = fresh.lids!(shut);
    return Object.assign([...dress(fresh, items).filter(i => !i.mat.eye), ...L.fresh], { maps: items.maps, fresh: L.fresh });
  }
});
/** The skin of S with the mouth of T: the lower lip goes where it belongs, and the chin gives way. */
function lip(m: Mesh, S: Person, T: Person) {
  const { x = 0, y, w, lipL = .018 } = S.mouth, up = curve(S.mouth.up), lo = curve(S.mouth.lo), to = curve(T.mouth.lo), p = m.p.slice();
  for (let i = 0; i < p.length; i += 3) {
    const u = (p[i] - x) / w;
    if (u <= -1 || u >= 1 || p[i + 2] < .05) continue;
    const l = lo(u), t = p[i + 1] - y, k = step(up(u), l, t) * step(l - lipL * 2 - .07, l - lipL * 2, t);
    if (k > 0) p[i + 1] += (to(u) - l) * k * step(.05, .13, p[i + 2]);
  }
  return shaped(m, p);
}
/** The head for the small circle. It stands in the light that was worked out for the other one. */
function headshot(c: Clay): Shown {
  if (c.face) return c.face; const S = tight(c.S), { like } = c;
  if (like?.face) try {
    const fresh = at(c.level, c.view, 2, like.face.tape, () => rehead(S, c.items, c.S, false));
    if (fresh.length === like.face.items.length) return c.face = { S, tape: like.face.tape, items: dress(fresh, like.face.items) };
  } catch (e) { if (!(e instanceof OtherPerson)) throw e; }
  const own = c.items.slice(0, c.items.own), skin = own.find(i => i.mat.throat && i.mat.skin);
  const ears = own.filter(i => i.mat.skin && i !== skin && !i.uv), tape = blank();
  const plain = ({ p, n, uv, t }: Mesh): Mesh => ({ p, n, uv, t });
  S.lent = skin ? [skin, ...ears].map(plain) : null;
  const items = at(c.level, c.view, 1, tape, () => rehead(S, c.items, c.S, true, i => skin && i.mat.throat && Object.assign(i, lip(plain(i), c.S, S))));
  S.lent = null;
  const bare = items.slice(0, items.own).filter((i, k) => {
    const o = own[k];
    if (i.mat.bare || o.p.length !== i.p.length) return true;
    i.amb = o.amb;
    i.ao = o.ao;
    i.lit = o.lit;
    i.front = o.front;
    return false;
  });
  roomLight(bare, lampsOf(S), { ...c.level, open: true });
  return c.face = { S, tape, items };
}
/** Part of a picture, drawn with a margin and from an even corner, so that its pixels come out exactly as in the whole one. */
function patch(items: Items, look: Look, shot: Shot, [x, y, w, h]: Point): Picture {
  const x0 = x - 3 & -2, y0 = y - 3 & -2, W = x + w + 3 - x0;
  const { data } = draw(items, look, { ...shot, region: [x0, y0, W, y + h + 3 - y0] }), out = new Uint8ClampedArray(w * h * 4);
  for (let j = 0; j < h; j++) {
    const o = ((y - y0 + j) * W + x - x0) * 4;
    out.set(data.subarray(o, o + w * 4), j * w * 4);
  }
  return { width: w, height: h, data: out };
}
/** Where the picture changes when the eyes shut, in its pixels: round the eyes, open and shut, as they now stand, and round
    whatever else says that it `winks`. */
function blinking(items: Items, fresh: Item[], width: number, height: number, scale: number, v: Frame) {
  const far = 6.5, box = [9e9, 9e9, -9e9, -9e9];
  const take = (P: Float32Array, i: number) => {
    const w = far * scale / (far - P[i + 2]), x = width / 2 + (P[i] - v.cx) * w, y = height / 2 - (P[i + 1] - v.cy) * w;
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x);
    box[3] = Math.max(box[3], y);
  };
  for (const { P } of [...fresh, ...items.filter(i => i.mat.eye)]) for (let i = 0; i < P.length; i += 3) take(P, i);
  for (const { P, p, mat: { winks: b } } of items) if (b)
    for (let i = 0; i < P.length; i += 3) if (p[i] > b[0] && p[i + 1] > b[1] && p[i] < b[2] && p[i + 1] < b[3]) take(P, i);
  const pad = .012 * scale, x = Math.max(0, Math.floor(box[0] - pad)), y = Math.max(0, Math.floor(box[1] - pad));
  return [x, y, Math.min(width, Math.ceil(box[2] + pad)) - x, Math.min(height, Math.ceil(box[3] + pad)) - y];
}
/** What goes on from the head to the body (neck, long hair, a scarf) is in both, from the seam to `lapse` above it, so that
    no gap opens when the head turns or is lifted. Of the skin only what is as narrow as the neck: a corner of the jaw left
    on the body would stick out beside a turned head. Hair and cloth `fade` there, each half under the other, instead of
    ending in a cut. */
const lapse = .17;
const stump = (seam: number, neck: number): Shot['trim'] => (x, y, z, mat) => y > seam + lapse || (mat.skin && y > seam && Math.abs(x) > neck);
/** Three pictures of a sculpture: body, head, and the two eyes shut. `back` is painted behind the body. */
export function layers({ S, items }: Shown, level: Level, width: number, height: number, v: Frame, back?: Backdrop) {
  const shot = { ...level, width, height, scale: width / v.side, cx: v.cx, cy: v.cy }, t = [performance.now()];
  const lap = () => t.push(performance.now()), look = lampsOf(S), neck = S.seam ?? -.03;
  const body = draw(items, look, {
    ...shot, back, only: i => !i.head || i.mat.throat, trim: stump(neck, (S.face?.neck ?? 1) + .012), fade: [neck + lapse, neck + .09]
  });
  lap();
  const face = draw(items, look, { ...shot, only: i => i.head, trim: (x, y) => y < neck, fade: [neck, neck + .045] }); lap();
  const shut = items.lids!(1); roomLight(shut.fresh, look, { ...level, open: true });
  const region = blinking(items, shut.fresh, width, height, shot.scale, v);
  const blink = patch(shut, look, { ...shot, only: i => i.head, trim: (x, y) => y < neck, fade: [neck, neck + .045] }, region);
  lap(); S.shut = 0; if (items.was) items.was.shut = 0;
  return { body, face, blink, region, ms: t.slice(1).map((e, i) => e - t[i]) };
}

const clear = (): Picture => ({ width: 1, height: 1, data: new Uint8ClampedArray(4) });
/** Every use the game makes of a person. */
export function show(c: Clay, use: Use, width: number): Sculpture & { ms: number[] } {
  const { S, level } = c, { tall = 1, back } = S;
  if (use === 'poster' || use === 'card') {
    const height = Math.round(width * 5 / 6), { cx, cy, side } = S.view, t = performance.now();
    return { body: draw(c.items, lampsOf(S), { ...level, width, height, scale: width / side, cx, cy }), face: clear(), blink: clear(), region: [0, 0, 1, 1], ms: [performance.now() - t] };
  }
  if (use === 'figure') {
    const height = width * 2, t = performance.now(), body = draw(c.items, lampsOf(S), { ...level, width, height, scale: width / (2.62 * small), cx: 0, cy: .2 });
    return { body, face: clear(), blink: clear(), region: [0, 0, 1, 1], ms: [performance.now() - t] };
  }
  if (use === 'portrait') {
    const height = Math.round(width * 7 / 6);
    return layers(c, level, width, height, tallView(S), tall > 1 ? back : (x, y, o) => back(x, y * 7 / 6, o));
  }
  if (use === 'avatar') return layers(c, level, width, width, squareView(S), tall > 1 ? (x, y, o) => back(x, y / tall, o) : back);
  const f = headshot(c); return layers(f, level, width, width, S.crop ?? squareView(S), back);
}
