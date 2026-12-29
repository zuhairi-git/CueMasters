// Hair and beards for any grown-up of the engine. Azimuths run from the front to the viewer's right, in degrees; `flip` turns any part to the other side.
import type { Add, Cloth, Field, Made, Material, Person, Point, Relief, RollShape } from '../types';
import type { Wearer } from './fabric';
import { abs, sin, cos, PI, max, min, sqrt, hypot, floor, atan2, clamp, mix, step, unit, cross, dot, curve, rand, ell, limb, su, sym, front, slopeAt, smooth, nets, sheet, roll, orb, lin } from '../engine/clay';
import { C0, cloth, hairOf, scalp } from '../engine/figure';
import { RAD, span, plus, shade } from './fabric';
import { also, inSkin } from './finish';

export type Lock = RollShape & { c?: string; mat?: Material };
export interface HairOptions {
  c?: string; flip?: number | boolean; grey?: string; greyK?: number; gloss?: number;
  /** Other colours: of the locks over the ears, and of those near the azimuths `at` (as wide as `band`). */
  temples?: string; streak?: string; at?: number | Point; band?: number;
  /** The colour of what ties it, where it is wound up, its parting, how large and how many its locks are. */
  tied?: string; place?: Point; part?: number; size?: number; n?: number;
  end?: number; over?: number; long?: number; thin?: number; core?: string;
}
/** The tools for one head of hair, see `kit`. A key is [azimuth, elevation, lift, half width, half thickness]. */
export interface HairKit {
  F: Wearer; S: Made; H: Add; s: ReturnType<typeof scalp>; q: number; c: string; o: HairOptions;
  dye(c: string): Cloth; rnd(): number; plot?: Field; falls: Material;
  /** Places on the skull, and on a pillar round it. */
  on(a: number, e: number, l: number, w: number, d?: number): Point;
  at(a: number, y: number, R: number, w: number, d?: number): Point;
  /** Combed back: `x` from ear to ear (-1..1), `f` over the top from the brow (0) to the nape (180). */
  over(x: number, f: number, l: number, w: number, d?: number): Point;
  /** One lock through places on the head. */
  lay(K: Point[], m?: Lock): unknown;
  /** `n` locks side by side between lists of keys, each made into places by `as` (azimuth and elevation, if it is not given). */
  flow(L: Point[][], n: number, m?: Lock, as?: HairKit['on']): void;
  cap(line: Point[], dark?: number): void;
  /** Broad locks down the back of the head. */
  nape(low?: number, w?: number): void;
  /** Short sides, combed back over the ears: [azimuth, elevation at the front and behind, half width, lift]. */
  sides(rows: Point[], which?: number[], m?: Lock): void;
  /** Keeps a hanging lock before the shoulder it falls over, whatever is worn on it. */
  rest(K: Point[], lift?: number): Point[];
}
interface Hang { w?: number; R?: number; wave?: number; m?: Lock }

/** A list of keys between several lists of the same shape. */
const between = (L: Point[][], t: number) => {
  const u = t * (L.length - 1), i = min(L.length - 2, floor(u)), e = u - i, s = [L[max(0, i - 1)], L[i], L[i + 1], L[min(L.length - 1, i + 2)]];
  return s[1].map((k, j) => k.map((b, m) => {
    const a = s[0][j][m], c = s[2][j][m], d = s[3][j][m];
    return b + .5 * e * (c - a + e * (2 * a - 5 * b + 4 * c - d + e * (3 * (b - c) + d - a)));
  }));
};
/** Half the width of a face at a height, over that of the broadest pilot, for whom the beards were first made. */
const JAW = curve([[.05, .22], [.1, .239], [.15, .296], [.2, .33], [.25, .346], [.3, .347], [.35, .338], [.4, .324], [.45, .313], [.5, .306], [.6, .302]]);
const wide = (S: Made) => {
  const f = S.faceField;
  const at = (y: number) => { let x = .5; for (let i = 0; i < 16; i++) x -= f(x, y, -.03) * .9; return x; };
  const W = curve([.1, .15, .2, .25, .3, .35, .4, .45, .5, .6].map(y => [y, at(y)])); return (y: number) => W(clamp(y, .1, .6)) / JAW(clamp(y, .1, .6));
};

// ================================================================ hair
export const SHORT = [[0, .82], [30, .8], [44, .76], [56, .69], [66, .6], [76, .44], [92, .42], [100, .5], [115, .4], [140, .2], [180, .12]];
export const LONG = [[0, .82], [25, .81], [45, .75], [60, .66], [70, .53], [80, .42], [92, .34], [100, .22], [130, .1], [180, .05]];
/** The tools for one head of hair. Colours: `c`; `grey` threads through all of it (`greyK`); `temples` for the locks over
    the ears; `streak` for the locks near the azimuths `at` (as wide as `band`). */
export function kit(F: Wearer, o: HairOptions = {}): HairKit {
  const { S, H } = F;
  const s = scalp(S), c = o.c ?? S.hair.c, q = o.flip ? -1 : 1, dyes: Record<string, Cloth> = {};
  const dye = (c: string) => dyes[c] ??= hairOf(c, { grey: o.grey, greyK: o.greyK, gloss: o.gloss ?? .2, power: 16, root: .56, tip: 1.2 });
  const tint = (p: Point) => {
    const x = p[0], z = p[2] - C0[2], a = atan2(x, z) / RAD * q, e = p[1];
    if (o.streak && [o.at ?? -20].flat().some(b => abs(a - b) < (o.band ?? 13))) return o.streak;
    return o.temples && abs(a) > 47 && e < .86 && abs(a) < 130 ? o.temples : 0;
  };
  const k = {

    F, S, H, s, q, c, o, dye, rnd: rand(41),
    on: (a: number, e: number, l: number, w: number, d?: number): Point => [...s.round([a * q, e, l]), w, d ?? w * .68],
    at: (a: number, y: number, R: number, w: number, d?: number): Point => [...s.pillar(a * q, y, R), w, d ?? w * .68]
  } as HairKit;
  /** Combed back: `x` from ear to ear (-1..1), `f` over the top from the brow (0) to the nape (180). */
  k.over = (x, f, l, w, d) => { const r = sqrt(1 - min(.99, x * x)); return [...s.at([x * q, sin(f * RAD) * r, cos(f * RAD) * r], l), w, d ?? w * .68]; };
  /** One lock through places on the head. */
  k.lay = (K, m = {}) => {
    const { c: own, mat, ...r } = m, mid = K[K.length >> 1];
    return H(s.own(roll(K, {
      n: 6, round: 32, ribs: 6, deep: .11, square: 2.3, blunt: .9, blunt0: .4, out: s.hang, ...r
    })), { ...dye(own ?? (tint(mid) || c)), ...mat });
  };
  /** `n` locks side by side between lists of keys, each made into places by `as` (azimuth and elevation, if it is not given). */
  k.flow = (L, n, m, as = k.on) => {
    for (let i = 0; i < n; i++) {
      const K = between(L, n < 2 ? .5 : i / (n - 1)), h = 1 + .16 * sin(i * 2.4 + 1);
      k.lay(K.map(([a, b, l, w, d]) => as(a, b, l > 0 ? l * h : l, w, d)), { out: s.out, ...m });
    }
  };
  k.cap = (line, dark = .5) => {
    const [m, hole] = s.cap(line), C = dye(c).c;
    H(m, { ...dye(c), hole, twoSided: true, paint: (_, v) => { for (let j = 0; j < 3; j++) v[j] = C[j] * dark; } });
  };
  /** Broad locks down the back of the head. */
  k.nape = (low = -18, w = .1) => {
    for (const a of [-160, -120, 120, 160])
      k.lay([k.on(a, 62, .05, w * .6), k.on(a, 38, .06, w), k.on(a, 10, .04, w), k.on(a, low, .01, w * .5)], { n: 3, round: 22, out: s.out });
  };
  /** Short sides, combed back over the ears: [azimuth, elevation at the front and behind, half width, lift]. */
  k.sides = (rows, which = [-1, 1], m) => {
    for (const z of which)
      for (const [a, e0, e1, w, l] of rows)
        k.lay([
          [a - 4, e0 - 8, -.015, w * .25], [a + 1, e0 + 2, .008, w * .7], [a + 10, mix(e0, e1, .45), l, w], [a + 28, mix(e0, e1, .8), l, w],
          [a + 52, e1 * .75, l * .6, w * .8], [a + 78, e1 * .3 - 6, .01, w * .25]
        ].map(([a, e, l, w]) => k.on(a * z, e, l, w)), { n: 5, round: 24, ...m, out: s.out });
  };
  /** Keep a hanging lock before the shoulder it falls over, whatever is worn on it. */
  k.rest = (K, lift = 0) => K.map(p => {
    if (p[1] > .06 || p[2] < -.1) return p;
    const z = F.top(p[0], min(p[1], -.06)) + (o.over ?? 0) + lift, t = step(.06, -.1, p[1]);
    return z > -.2 ? [p[0], p[1], mix(p[2], max(p[2], z + (p[4] ?? p[3]) * .8), t), p[3], p[4]] : p;
  });
  k.falls = { throat: true }; // seen both with the head and with the body
  return k;
}
/** Hair laid from a parting at azimuth P down either side of the brow; what is over it lies further back. The lists go from the hairline up to the crown. */
const WINGS = [
  [[0, 29, -.012, .02], [14, 28, .026, .046], [36, 20, .042, .056], [56, 5, .046, .056], [80, -12, .036, .046], [112, -26, .018, .02]],
  [[0, 44, 0, .022], [16, 45, .06, .056], [42, 36, .078, .07], [66, 18, .076, .066], [92, -3, .054, .054], [124, -20, .022, .022]],
  [[0, 62, .01, .03], [26, 72, .09, .08], [74, 66, .112, .092], [100, 44, .1, .086], [118, 18, .075, .074], [144, -8, .03, .03]]];
export const wing = (P: number, z: number): Point[][] => WINGS.map(L => L.map(([a, ...r]) => [z * a + P * (1 - step(0, 60, a)), ...r]));
/** Loose hair: from the parting over the temple and down beside the face to the height `end(t)`; `t` 0 is next to the face, 1 behind it. */
function curtain(k: HairKit, P: number, z: number, n: number, end: (t: number) => number, {
  R = .345, out = 0, wave = 0, tuck = 0, w = 1, from = 0, m = {}
}: Hang & { tuck?: number; from?: number; out?: number } = {}) {
  for (let i = 0; i < n; i++) {
    const t = mix(from, 1, n < 2 ? 0 : i / (n - 1)), p = sin(P * RAD), x = (e: number) => mix(p, z * .94, e), A = z * mix(62, 96, t), y1 = end(t);
    const u = mix(.054, .086, t) * w, r = R + .025 * t, rows = max(3, Math.round((.62 - y1) / .16));
    const K = [
      k.over(p, mix(36, 92, t), -.008, u * .3), k.over(x(.26), mix(37, 90, t), mix(.045, .085, t), u * .95),
      k.over(x(.62), mix(34, 82, t), mix(.066, .12, t), u * 1.06), k.on(P * .05 + z * mix(54, 86, t), mix(9, 23, t), mix(.062, .115, t), u * 1.04)
    ];
    for (let j = 0; j <= rows; j++) {
      const e = j / rows, y = mix(.6, y1, e), g = z * out * e + wave * sin(e * 7 + t * 5 + z);
      K.push(k.at(
        A + g * 60, y, r + abs(out) * e * .3 - tuck * step(.55, 1, e) + wave * .5 * cos(e * 7 + t * 5), u * mix(1, tuck ? .9 : .8, e) * (j === rows ? .5 : 1)
      ));
    }
    k.lay(k.rest(K, (n - 1 - i) * .02), { n: 5, ribs: 5, ...m, mat: y1 < 0 ? k.falls : {} });
  }
}
/** The same behind the head, broad and plain. */
const behind = (k: HairKit, y1: number, { w = .11, R = .36, m = {}, wave = 0 }: Hang = {}) => {
  for (const a of [-160, -128, 128, 160, 180])
    k.lay([
      k.on(a, 74, .06, w * .7), k.on(a, 40, .08, w), k.at(a, .6, R + .02, w), k.at(a, mix(.6, y1, .5), R, w), k.at(a, y1 + .06, R - .02, w * .8),
      k.at(a, y1, R - .03, w * .3)
    ], {
      n: 3, round: 24, ...m, c: shade(k.c, .72), mat: { bare: .4, ...(y1 < 0 ? k.falls : {}) }
    });
};
/** Combed tight from the hairline to one place, where it is tied: [azimuth, elevation]. */
export const gather = (k: HairKit, line: Point[], binding: Point, n: number, {
  from = 0, to = 170, w = .062, lift = .03
}: { from?: number; to?: number; w?: number; lift?: number } = {}) => {
  const L = curve(line);
  const dir = (a: number, e: number) => [sin(a * RAD) * cos(e * RAD), sin(e * RAD), cos(a * RAD) * cos(e * RAD)];
  const B = dir(binding[0], binding[1]);
  for (const [i, a] of [...span(n, from, to), 74].entries()) for (const z of a ? [-1, 1] : [1]) {
    const y = L(a);
    const A = dir(z * a * k.q, Math.asin(clamp((y - C0[1]) / .368, -.95, .95)) / RAD - (a < 45 ? mix(7, 2, step(15, 40, a)) : mix(2, 9, step(48, 70, a))));
    const W = Math.acos(clamp(dot(A, B), -1, 1)) || 1e-3;
    const g = (t: number) => {
      const u = sin((1 - t) * W) / sin(W), v = sin(t * W) / sin(W);
      return unit([A[0] * u + B[0] * v, A[1] * u + B[1] * v, A[2] * u + B[2] * v]);
    };
    k.lay([
      [0, -.05, .9], [.13, lift * .55, 1.06], [.35, lift * 1.2, 1.05], [.65, lift * 1.15, .9], [1, lift * .6, .45]
    ].map(([t, h, u]) => [...k.s.at(g(t), h * (1 + .15 * sin(i * 2.4 + z))), w * u, w * u * .6]), { out: k.s.out, n: 5, blunt0: 0, round: 28 });
  }
};
/** A plait along places [x, y, z, half width]: strands that come in from either side in turn. `up` is the way its face looks. */
export function plait(k: HairKit, way: Point[], up: (p: Point, t: number) => Point, m: Lock = {}) {
  const W = smooth(way, 8), len = [0];
  for (let i = 1; i < W.length; i++) len.push(len[i - 1] + hypot(...[0, 1, 2].map(j => W[i][j] - W[i - 1][j])));
  const at = (d: number): Point => {
    let i = 0;
    while (i < W.length - 2 && len[i + 1] < d) i++;
    const e = clamp((d - len[i]) / (len[i + 1] - len[i]));
    return W[i].map((v, j) => mix(v, W[i + 1][j], e));
  };
  let d = 0, i = 0; const L = len[W.length - 1];
  while (d < L) {
    const p = at(d), w = p[3], g = 1.05 * w, a = at(max(0, d - .01)), b = at(min(L, d + .01)), T = unit([0, 1, 2].map(j => b[j] - a[j]));
    const o = up(p, d / L), n = dot(o, T), O = unit(plus(o, T, -n)), X = cross(O, T), z = i % 2 ? 1 : -1;
    const P = (x: number, t: number, h: number) => plus(plus(plus(p, X, x * z * w), T, t * w), O, h * w);
    k.lay([
      [...P(.35, -1.15, -.25), w * .34], [...P(.72, -.5, .12), w * .56], [...P(.62, .35, .34), w * .6], [...P(.05, 1.15, .3), w * .5],
      [...P(-.42, 1.6, -.1), w * .22]
    ].map(p => [...p, p[3] * .85]), {
      out: () => O, n: 2, round: 18, ribs: 3, deep: .12, blunt: .6, ...m
    });
    d += g; i++;
  }
  return at(L);
}
/** A little tie round a tail at p, along T. */
export const binding = (H: Add, p: Point, T: Point, r: number, c: string, o: Material = {}) => {
  const X = unit(cross(T, abs(T[1]) > .9 ? [0, 0, 1] : [0, 1, 0])), Y = cross(T, X);
  H(roll(span(13, 0, 12).slice(0, 12).map(i => [
    ...plus(plus(p, X, cos(i * PI / 6) * r), Y, sin(i * PI / 6) * r), r * .42, r * .36
  ]), { out: q => unit(plus(q, p, -1)), closed: true, n: 2, round: 12 }), { ...cloth(c), ...o });
};
/** A lock wound up like a snail on a place, its face looking along N. */
const snail = (k: HairKit, p: Point, N: Point, r: number, turn0: number, { turns = 1.55, keys = 10, fat = .44, tall = .5, z = 1, ...m }: Lock & {
  turns?: number; keys?: number; fat?: number; tall?: number; z?: number
} = {}) => {
  const X = unit(cross(abs(N[1]) > .9 ? [0, 0, 1] : [0, 1, 0], N)), Y = cross(N, X);
  const K = span(keys, 0, 1).map(t => {
    const a = z * (turn0 + t * turns * 2 * PI), R = r * mix(1, .12, t ** .9);
    return [...plus(plus(plus(p, X, cos(a) * R), Y, sin(a) * R), N, r * tall * t), r * fat * mix(.55, 1, step(0, .2, t)) * mix(1, .8, t), r * fat * 1.05];
  });
  return k.lay(K, { out: () => N, n: 3, round: 14, ribs: 0, square: 2, blunt: .9, blunt0: .5, ...m });
};
export const SIDES = [[47, 24, 54, .05, .042], [53, 12, 38, .05, .038], [61, -2, 22, .046, .034], [68, -14, 8, .042, .03], [72, -24, -6, .036, .024]];

/** Hair clipped so short that it is only a colour of the scalp: it fades into the skin and has no edge that could show. */
const rim = curve(SHORT);
const above = (x: number, y: number, z: number) => {
  const b = abs(atan2(x, z - C0[2])) / RAD;
  return (y - rim(b)) / hypot(1, (rim(b + 4) - rim(b - 4)) / (8 * RAD * .34));
};
export const faded = (S: Person, colour: string): Person => {
  const C = lin(colour);
  return also(S, items => inSkin(items, (s, col) => {
    if (s.y < .3) return; const e = above(s.x, s.y, s.z); if (e < -.05) return;
    const a = atan2(s.x, s.z - C0[2]), t = step(-.034, .026, e + .003 * sin(a * 61) + .002 * sin(a * 143));
    const g = .86 + .1 * cos(a * 36 + s.y * 30) + .06 * cos(a * 97 - s.y * 40);
    for (let j = 0; j < 3; j++) col[j] = mix(col[j], C[j] * g, t); s.gloss *= 1 - .4 * t;
  }));
};

export const hair = {
  /** Short, brushed forward into a soft fringe. */
  crop(F: Wearer, o: HairOptions) {
    const k = kit(F, o); k.cap(SHORT); k.nape(); k.sides(SIDES);
    k.flow([[-.8, 1], [0, 0], [.76, 1]].map(([x, b]) => [
      [x * .7 - .1, 104, .01, .03], [x * .92 - .06, 80, .055, .07], [x - .03, 54, .07, .078], [x * .98 + .05, 34, .064, .07],
      [x * .94 + .13, 21 - 3 * b, .046, .05], [x * .92 + .19, 15 - 3 * b, .03, .022]
    ]), 7, { blunt: .7 }, k.over);
    k.flow([-.6, .1, .62].map(x => [
      [x * .4 - .1, 118, .02, .03], [x * .8 - .08, 92, .1, .066], [x * .96 - .02, 66, .118, .068], [x * .94 + .08, 46, .108, .054],
      [x * .9 + .18, 35, .085, .018]
    ]), 5, {}, k.over);
  },
  /** A clean side parting. */
  side(F: Wearer, o: HairOptions) {
    const k = kit(F, o); k.cap(SHORT); k.nape(); k.sides(SIDES);
    k.flow([
      [[-40, 14, -.02, .018], [-30, 22, .022, .04], [-8, 25, .044, .054], [18, 22, .05, .056], [40, 11, .04, .048], [59, -4, .016, .018]],
      [[-46, 28, -.02, .022], [-36, 42, .045, .058], [-10, 49, .078, .074], [28, 45, .082, .074], [58, 26, .06, .06], [80, 5, .02, .02]],
      [[-56, 46, -.01, .026], [-60, 68, .055, .068], [-10, 86, .078, .086], [76, 72, .08, .082], [96, 42, .055, .068], [112, 8, .01, .02]]
    ], 6, { ribs: 7 });
    k.lay([k.on(-40, 21, 0, .01), k.on(-24, 33, .07, .026), k.on(2, 37, .105, .03), k.on(28, 30, .1, .026), k.on(50, 14, .06, .006)], { ribs: 4 });
  },
  /** Nothing at all: the skull is made rounder on top (see `dressed`), its colour is painted (see `faded`). */
  bald() { },
  /** A bob with a full fringe. */
  bob(F: Wearer, o: HairOptions = {}) {
    const k = kit(F, o), y = o.end ?? .16;
    k.cap(LONG); behind(k, y); for (const z of [1, -1]) curtain(k, 0, z, 4, t => y + .02 * t, { tuck: .06, from: .15, w: 1.1, R: .335 });
    k.flow([-.84, 0, .84].map(x => [
      [x * .5, 96, .03, .03], [x * .8, 74, .085, .066], [x * .96, 48, .092, .07], [x, 24, .07, .064], [x * .98, 8, .048, .056], [x * .96, 2, .03, .03]
    ]), 9, { blunt: .5 }, k.over);
  },
  /** Combed up to the crown; the tail swings out to one side. */
  pony(F: Wearer, o: HairOptions = {}) {
    const k = kit(F, o), q = k.q; k.cap(LONG); gather(k, LONG, [180, 58], 9);
    const T = [
      [0, .96, -.33], [.13, 1.1, -.42], [.32, 1.06, -.44], [.45, .84, -.42], [.47, .56, -.38], [.41, .3, -.34], [.34, .1, -.32]
    ].map(([x, y, z]) => [x * q, y, z]);
    const u = [.05, .085, .1, .1, .095, .075, .02];
    for (const [i, [a, b]] of [[-.9, .1], [-.2, .9], [.6, .8], [1, -.1], [.2, -.6]].entries())
      k.lay(T.map((p, j) => [
        p[0] + a * u[j] * .62 * (abs(T[j][0]) > .3 ? 1 : .7) * q, p[1] + (j < 3 ? a * u[j] * .6 : -.02 * i * (j > 5 ? 1 : 0)), p[2] + b * u[j] * .7, u[j] * .72,
        u[j] * .6
      ]), { out: () => unit([.2 * q, .3, 1]), n: 5, mat: { hangs: true } });
    binding(k.H, [0.035 * q, 1.0, -.36], unit([.6 * q, .7, -.3]), .075, o.tied ?? '#a3222e');
  },
  /** Combed up into a round bun on top. */
  topbun(F: Wearer, o: HairOptions = {}) {
    const k = kit(F, o);
    k.cap(LONG);
    gather(k, LONG, [180, 76], 9);
    coil(k, o.place ?? [0, 1.09, -.13], unit([.1, .4, .9]), o.size ?? .14);
  },
  /** A middle parting and two plaits that lie before the shoulders. */
  braids(F: Wearer, o: HairOptions = {}) {
    const k = kit(F, { part: 0, ...o }), y = o.end ?? -.5; k.cap(LONG); k.nape(-26);
    for (const z of [1, -1]) {
      k.flow(wing(o.part ?? 0, z), 4);
      const way = k.rest([
        [.255, .4, -.16, .04], [.3, .24, -.12, .06], [.325, .08, -.02, .066], [.325, y * .2, .06, .066], [.31, y * .52, .12, .064], [.3, y * .8, .14, .056],
        [.295, y, .14, .04]
      ].map(([x, ...r]) => [x * z, ...r]));
      const e = plait(k, way, () => unit([.25 * z, .1, 1]), { mat: k.falls });
      binding(k.H, [e[0], e[1] - .02, e[2]], [0, 1, 0], .044, o.tied ?? '#a3222e', k.falls);
      k.lay([
        [e[0], e[1], e[2], .03], [e[0], e[1] - .06, e[2] + .005, .046], [e[0] + .01 * z, e[1] - .13, e[2], .008]
      ].map(p => [...p, p[3] * .8]), { mat: k.falls });
    }
  },
  /** A round cloud of clay curls. */
  afro(F: Wearer, o: HairOptions = {}) { cloud(kit(F, o), [0, .69, -.1], [.49, .48, .43], .1, 84); },
  /** Short curls, close to the head. */
  curls(F: Wearer, o: HairOptions = {}) {
    const k = kit(F, o);
    k.cap(SHORT, .4);
    cloud(k, [0, .69, -.07], [k.S.face.w + .05, .37, .38], o.size ?? .07, o.n ?? 104, { ...o, short: true });
  },
};
/** One long lock coiled up: a knot of hair at c that looks along N. */
export function coil(k: HairKit, c: Point, N: Point, r: number) {
  const X = unit(cross([0, 1, 0], N)), Y = cross(N, X);
  const K = span(25, 0, 24).map(i => {
    const a = 2.3 - i * .5, R = r * (1 - i / 28) ** .75, w = r * .44 * (1 - i / 50) * min(1, .4 + i * .3);
    return [...plus(plus(plus(c, X, cos(a) * R * k.q), Y, sin(a) * R * .94), N, .05 + i * .0036), w, w * 1.1];
  });
  k.lay(K, { out: () => N, n: 3, ribs: 5, deep: .1 });
  k.H(orb(plus(c, N, -.01), [r * 1.17, r * 1.13, r * .9], 30, 20), { ...k.dye(k.c), paint: null, c: k.dye(k.c).c.map(v => v * .6) });
}
/** Curls packed round an egg, free of the face, over a dark lump that closes the gaps. */
function cloud(k: HairKit, c: Point, r: Point, size: number, n: number, { short }: { short?: boolean } = {}) {
  const S = k.S, L = curve(short ? SHORT : LONG), low = short ? .3 : .04, face = S.face.w, C = k.dye(k.c).c;
  const bare = (p: Point, e: number) =>
    p[1] < C0[1] + low - .4 || (short ? p[1] < L(atan2(
      abs(p[0]), p[2] - C0[2]
    ) / RAD) + e : p[2] > -.04 && p[1] < .8 + e && abs(p[0]) < face - .005 + e + max(0, p[2]) * .25);
  const m = sheet(48, 30, (u, v) => {
    const a = u * 2 * PI, b = v * PI * .84;
    return [c[0] + sin(a) * sin(b) * r[0] * .97, c[1] + cos(b) * r[1] * .97, c[2] + cos(a) * sin(b) * r[2] * .97];
  }, true, true);
  k.H(m, {
    ...k.dye(k.c), twoSided: true, hole: (x, y, z) => bare([x, y, z], -.02), paint: (_, v) => {
      for (let j = 0; j < 3; j++) v[j] = C[j] * .5;
    }
  });
  const put = (p: Point, N: Point, i: number, w = 1) =>
    snail(k, p, N, size * w * (.88 + .3 * k.rnd()), k.rnd() * 6.3, { z: i % 2 ? 1 : -1, turns: 1.35, keys: 9, fat: .46, tall: .45 });
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + .5) / n, s = sqrt(1 - y * y), a = i * 2.39996, d = [s * sin(a), y, s * cos(a)];
    const p = [c[0] + d[0] * r[0], c[1] + d[1] * r[1], c[2] + d[2] * r[2]];
    if (bare(p, size * .55) || p[2] < -.3 && p[1] < .9 || d[2] < -.6) continue; put(p, unit([d[0] / r[0], d[1] / r[1], d[2] / r[2]]), i);
  }
  // the edge round the face
  for (const [i, a] of span(9, -62, 62).entries()) {
    const e = mix(24, short ? 8 : 14, (a / 62) ** 2), p = k.on(a, e, short ? .035 : .06, 0).slice(0, 3);
    put(p, unit(plus(k.s.out(p), [0, 0, .4])), i, .92);
  }
  if (!short)
    for (const z of [-1, 1])
      for (const [i, [x, y]] of [[.33, .63], [.35, .5], [.36, .37]].entries()) put([z * (face + x - .27), y, .05], unit([z * .5, 0, 1]), i + +(z > 0), 1);
}

// ================================================================ beards
/** Where a beard can grow, in the measures of the broadest pilot; everything is brought to the face of S. */
function chops(S: Made) {
  const W = wide(S), m = S.mouth, dy = m.y - .175, k = clamp(m.w / .1, .9, 1.25), zf = S.zf, chin = zf(0, .1) - .317;
  return {
    W, zf, dy, k, chin, z0: (x: number, y: number) => {
      let z = zf(x, y);
      for (let i = 0; i < 6 && !(z > -.2); i++) z = zf(x *= .97, y += .004);
      return z > -.2 ? z : .02;
    }
  };
}
/** How far inside a trimmed beard a place is (below 0: outside). `cheek`: the upper edge by how far from the middle; `gap` round the mouth. */
export function plot(S: Made, cheek: Point[], { gap = .008, neck = 0, lip = true, soul = true, low = -.05 }: {
  gap?: number; neck?: number; lip?: boolean; soul?: boolean; low?: number
} = {}) {
  const { W, dy } = chops(S), L = curve(cheek), m = S.mouth, up = curve(m.up), lo = curve(m.lo), lu = (m.lipU ?? .014) * 2, ll = (m.lipL ?? .018) * 2;
  return (x: number, y: number, z: number) => {
    const a = abs(x) / W(y), u = clamp((x - (m.x ?? 0)) / m.w, -1, 1), over = abs(x - (m.x ?? 0)) - m.w - gap, t = y - m.y;
    const q = sqrt(max(0, 1 - u * u)), mouth = max(over, t - up(u) - lu * q - gap, lo(u) - ll * q - gap - t);
    const rise = (L(a + .012) - L(a - .012)) / .024;
    return min(
      (L(a) + dy - y) / hypot(1, rise), mouth, y - low + .25 * max(0, .16 - z), lip ? 9 : L(0) + dy - y, z + .055 - .5 * step(.42, .3, y) * .1,
      soul ? 9 : max(t, abs(x) - .03)
    );
  };
}
export const STRAP = [[0, .272], [.05, .268], [.09, .25], [.13, .222], [.16, .19], [.2, .172], [.24, .2], [.272, .3], [.29, .42], [.305, .53], [.4, .56]];
/** A skin of clay on the jaw where `f` says so, `h` thick, combed towards the chin. The option `thin` is how much of the
    light its thin edge keeps: coloured lamps behind would make a bright line of it. */
export function fur(k: HairKit, f: Field, h: number | Relief, {
  deep = .0035, tone = .9, c = k.c, edge = .035
}: { deep?: number; tone?: number; c?: string; edge?: number } = {}) {
  const S = k.S, F = S.faceField, C = lin(c), G = k.o.grey && lin(k.o.grey), way = (x: number, y: number) => atan2(x, .95 - y);
  const lines = (x: number, y: number) => .5 + .5 * cos(way(x, y) * 100 + 1.2 * sin(y * 40 + x * 20));
  const g = (x: number, y: number, z: number) => {
    const d = F(x, y, z);
    if (d > .12 || d < -.06) return d;
    const e = f(x, y, z);
    return d - mix(-.028, typeof h === 'function' ? h(x, y) : h, step(-.012, edge, e)) + deep * lines(x, y) * step(0, .03, e);
  };
  k.H(nets(g, [-.42, -.08, -.1, .42, .56, .46], .0095), {
    ...k.dye(c), sheen: .6, hole: (x, y, z) => f(x, y, z) < -.007, paint: (q, v) => {
      if (k.o.thin) q.lit *= mix(k.o.thin, 1, step(.004, .05, f(q.x, q.y, q.z))); const l = lines(q.x, q.y);
      const e = tone * (1 - .3 * l * l) * (.92 + .1 * cos(way(q.x, q.y) * 290)) * mix(.8, 1, step(0, .05, f(q.x, q.y, q.z)));
      const s = G ? clamp((k.o.greyK ?? .5) * (.3 + 1.2 * step(.3, .9, .5 + .5 * cos(way(q.x, q.y) * 68)))) : 0;
      for (let j = 0; j < 3; j++) v[j] = mix(C[j], G ? G[j] : 0, s) * e; q.gloss = .2 * step(.004, .05, f(q.x, q.y, q.z));
    }
  });
}
/** The two rolls of a moustache through [x, y, half width], given for a mouth at .175; from the fifth on they stand free of the face. */
export function tache(k: HairKit, K: Point[], m: Lock & { free?: boolean } = {}) {
  const S = k.S, { k: w, dy, zf } = chops(S), z = (x: number, y: number) => zf(x, y) || .2;
  for (const q of [-1, 1]) {
    const zz = K.map(p => z(q * max(0, min(p[0] * w, .17)), max(p[1] + dy, S.mouth.y - .02)));
    k.lay(K.map(([x, y, r], i) => [q * x * w, y + dy, (m.free && i > 4 ? zz[4] + .02 + (i - 4) * .006 : zz[i] + .018 + .1 * max(0, .15 - y)), r, r * .95]), {
      out: () => [0, 0, 1], n: 7, round: 34, ribs: 7, deep: .13, square: 2, twist: (m.twist ?? .9) * q, blunt: .85, blunt0: .85
    });
  }
}
export const chin = (F: Wearer, o?: HairOptions) => kit({ ...F, H: F.head }, o);
const PLAIN = [[-.006, .262, .028], [.035, .252, .042], [.085, .222, .044], [.13, .184, .034], [.158, .148, .012]];
const DROOP = [[-.006, .262, .028], [.035, .252, .042], [.085, .222, .046], [.135, .175, .039], [.17, .12, .027], [.185, .065, .008]];
/** A beard with some length: a mass from ear to ear, combed in long locks that run together at the chin. `long` 1 reaches the collar, 3 the chest. */
function mane(k: HairKit, long: number) {
  const S = k.S, { W, dy, chin: dz } = chops(S), rest = (x: number, y: number) => k.F.top(x, y) + (k.o.over ?? .03);
  const drop = (y: number) => y > .04 ? y + dy * step(.04, .2, y) : .04 + (y - .04) * long;
  const down = (x: number, y: number) => { if (y > -.12) return -9; const z = rest(x, min(y, -.12)); return z > -.2 ? mix(-1, z, step(-.12, -.3, y)) : -9; };
  const at = (x: number, y: number, z: number, r = 0): Point => {
    const Y = drop(y);
    return [x * W(max(Y, .1)), Y, max(z + dz * step(.3, .1, y), down(x, Y) + r)];
  };
  const L = (K: Point[], n: number) => limb(K.map(([x, y, z, r]) => [...at(x, y, z, r * .4), r]), n), narrow = 1 - .12 * min(2, long - 1);
  const mass = su(.08, sym(L([
    [.286, .42, -.03, .03], [.294, .3, .01, .056], [.235, .14, .09, .088], [.12, .03, .18, .1], [0, .0, .215, .105]
  ], 8)), ell([0, -.06, .19 + dz], [.165, .13, .1]), ell([0, .07, .27 + dz], [.12, .06, .07]), ...(long > 1.2 ? [limb([
    [...at(0, -.03, .2), .125], [...at(0, -.08, .2, .05), .1 * narrow], [...at(0, -.13, .19, .04), .03]
  ])] : []));
  const m = S.mouth, edge = (x: number) => m.y - .051 + 3 * max(0, abs(x - (m.x ?? 0)) - .08) ** 1.3;
  k.H(nets(mass, [-.42, drop(-.24), -.12, .42, .5, .5], .012), {
    ...k.dye(k.c), hole: (x, y, z) => y > edge(x) + .012 && abs(x) < .2 && z > .12, paint: (q, v) => {
      const c = k.dye(k.c).c, e = .5 + .09 * sin(q.x * 90 + q.y * 30);
      for (let j = 0; j < 3; j++) v[j] = c[j] * e;
    }, ...(long > 1.4 ? k.falls : {})
  });
  const zb = front(mass);
  const lay = (K: Point[], w: number, own?: string) => k.lay(K.map(([x, y, u, h = .008]) => {
    const [X, Y] = at(x, y, 0);
    return [X, Y, (zb(X, Y) || zb(X * .96, Y) || zb(X * .88, Y) || .03) + h, w * u, w * .7 * u];
  }), { out: p => slopeAt(mass, p, .03), n: 7, round: 32, deep: .13, square: 2.2, c: own, mat: long > 1.4 ? k.falls : {} });
  const a = shade(k.c, .85), b = k.o.streak ?? shade(k.c, 1.12);
  for (const q of [-1, 1]) {
    const d = q > 0 ? .012 : 0, z = (K: Point[]) => K.map(([x, ...r]) => [q * x, ...r]);
    lay(z([[.292, .43, .35, -.004], [.312, .32, .95, .004], [.276, .16, 1.08], [.2, .01, 1.05], [.12, -.1 - d, .75], [.05, -.18 - d, .2, 0]]), .048, a);
    lay(z([
      [.262, .355, .25, -.004], [.255, .24, .85, .008], [.21, .1, 1.05, .014], [.145, -.03, 1, .014], [.075, -.125 + d, .7, .01], [.015, -.2 + d, .2, 0]
    ]), .052);
    lay(z([
      [.215, .265, .25, 0], [.2, .175, .8, .014], [.155, .06, 1.05, .022], [.1, -.045, 1, .022], [.045, -.125 - d, .7, .014], [-.005, -.19 - d, .2, .004]
    ]), .048, q > 0 ? undefined : b);
    lay(z([
      [.13, .135, .3, 0], [.115, .085, .85, .016], [.085, .005, 1.05, .028], [.045, -.075, .85, .026], [.012 + d, -.14, .25, .014]
    ]), .044, q > 0 ? b : undefined);
  }
  const front3: [Point[], number][] = [
    [[[-.08, .13, .2, -.004], [-.064, .08, .85, .016], [-.04, .0, 1, .026], [-.01, -.075, .8, .028], [.012 - .03 * (long - 1), -.13, .2, .018]], .038],
    [[[.08, .13, .2, -.004], [.066, .08, .85, .016], [.045, .0, 1, .026], [.022, -.07, .8, .028], [.03 * (long - 1), -.12, .2, .018]], .038],
    [[[-.012, .134, .2, -.004], [0, .085, .85, .02], [-.006, -.005, 1.1, .038], [.006, -.1, .85, .04], [.002, -.2, .18, .024]], .044]
  ];
  for (const [K, w] of front3) lay(K, w);
}
export const beard = {
  /** Boxed: short and trimmed, with its moustache. */
  short(F: Wearer, o: HairOptions = {}) {
    const k = chin(F, o);
    fur(k, plot(k.S, STRAP), (x, y) => .024 + .016 * step(.14, .03, y));
    tache(k, [[-.006, .26, .02], [.035, .252, .029], [.08, .23, .031], [.12, .2, .026], [.146, .168, .014]]);
  },
  /** Round the mouth and on the chin. */
  goatee(F: Wearer, o: HairOptions = {}) {
    const k = chin(F, o), S = k.S, { zf, dy } = chops(S), m = S.mouth, mx = m.x ?? 0, c = [mx * .5, m.y - .045];
    const ring = (x: number, y: number) => (1 - hypot((x - c[0]) / (m.w + .062), (y - c[1]) / .19)) * .16;
    fur(k, (x, y, z) => min(plot0(k, x, y, z), ring(x, y)), (x, y) => .02 + .012 * step(.14, .05, y));
    const z = (x: number, y: number) => {
      const Y = max(y, .035), v = zf(x, Y);
      return (v === v ? v : .22) - .5 * max(0, .035 - y);
    };
    for (const [x, w0, y1, d] of [
      [-.085, .036, .012, .012], [.085, .036, .012, .012], [-.048, .04, -.03, .02], [.048, .04, -.034, .02], [0, .042, -.056, .028]
    ])
      k.lay([
        [x * 1.02, .112, .25], [x, .075, .9], [x * .82, .03, 1], [x * .55, mix(.03, y1, .6), .75], [x * .3, y1, .18]
      ].map(([a, y, u], i) => [a + mx * .4, y + dy, z(a, y + dy) + d * [0, .8, 1, .9, .5][i], w0 * u, w0 * u * .7]), { out: () => [0, .1, 1], round: 26 });
    tache(k, [[-.006, .26, .022], [.035, .252, .032], [.08, .23, .034], [.12, .2, .03], [.15, .15, .016]]);
  },
  /** Full and combed long: `long` 1 reaches the collar, 3 the chest. */
  sage(F: Wearer, o: HairOptions = {}) { const k = chin(F, o); mane(k, o.long ?? 2.5); tache(k, DROOP); },
  /** A thick plain moustache. */
  moustache(F: Wearer, o: HairOptions) { tache(chin(F, o), PLAIN); },
};
const plot0 = (k: HairKit, x: number, y: number, z: number) =>
  (k.plot ??= plot(k.S, [[0, .275], [.05, .27], [.09, .25], [.13, .23], [.3, .2]], { gap: .008 }))(x, y, z);
