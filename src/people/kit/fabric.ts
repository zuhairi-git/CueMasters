// Cloth, metal and the fitting room: what every garment, hat and ornament is cut with. One `wearer` holds the measures of a
// person; every part of the kit is `part(P, options)`.
import type { Add, Cloth, ClothLook, Dyed, Field, Item, Made, Material, Mesh, Person, Point, Relief, RollShape, Sample, Skin } from '../types';
import { abs, sin, cos, PI, max, min, sqrt, hypot, exp, floor, sign, atan2, clamp, mix, step, unit, cross, dot, curve, detail, near, limb, su, sym, press, turn, front, slope, slopeAt, smooth, nets, sheet, roll, lin } from '../engine/clay';
import { shoulders, cloth, brass, bust } from '../engine/figure';
import { FORK, armOf, trunk } from '../engine/whole';

/** Something painted over a cloth of the colour `c`. */
export type Overlay = (s: Sample, col: Point, c: Point) => void;
export type Stuff = ClothLook & { over?: Overlay };
export interface Tweed { light?: string; bone?: boolean; k?: number; size?: number }
/** A band, a line of piping or a seam: see `marked`. */
export interface Mark { q: Field; r: number; h?: number; flat?: number; c?: string }
/** Ribs at a place: their phase, how high they stand, and which way they run. */
export type Rib = (x: number, y: number, z: number, s: Sample) => Point;
interface Shell { t?: number; gap: Point[]; neck?: number; relief?: Field; mid?: number; soft?: number; under?: number; h?: number }
export interface Lay3 {
  across?: number; per?: number; slack?: number; lift?: number; lump?: number; plump?: boolean; calm?: number; arch?: number; whole?: boolean; side?: number;
}
/** An inner and an outer edge, how thick, whether it rests on the field, and how far it is pulled in between. */
export type Edge = [Point, Point, number, number, Point?];
type High = (z: number) => number;
/** A person who is being dressed: measures, places on the body, and the tools that lay cloth there. Heights called dy are from
    the shoulders, `t` is how far a cloth stands off the skin, angles go round the neck from the front, in degrees. */
export interface Wearer {
  S: Made; w: number; y: number; n: number; skin: Field; bust: ReturnType<typeof bust>;
  /** Puts a thing on the body, or on the head: `H` as a hat has changed it, `head` as it was. */
  add: Add; H: Add; head: Add;
  /** The neckline of a jacket, and how wide things round the neck are cut. */
  N: number; k: number;
  /** How thick the clothes are so far, outside and under an open coat. */
  t: number; inner: number;
  /** The turn of the body. */
  B: Point; covered?: boolean; map?: Float32Array | null;
  off(t: number): Field;
  /** How far forward the clothes reach at a place, collars and all: what hair and beards lie on. */
  top(x: number, h: number): number;
  at(a: number, g: number, off?: number): Point;
  /** On a height beside the neck, `off` its skin. */
  beside(a: number, h: number, off: number): Point;
  side: number; arm(h: number): Point; sleeve(x: number, h: number): number;
  about(x: number, h: number, z: number): number; armhole(x: number, yy: number): number;
  worn(f: Field): Field; ring(a: number, r: number, dy: number): Point; box(reach: number, top?: number): Point;
  shell(cut: Shell, mat: Material): Field;
  girdle(f: Field, high: High, m?: number): Point[];
  loop(f: Field, high: High, wide: number, thick: number, mat: Material, o?: { up?: number }): unknown;
  lay3(f: Field, rows: Edge[], mat: Material, o?: Lay3): void;
  on(f: Field): (x: number, dy: number) => Point;
  stud(f: Field, x: number, dy: number, r: number, mat?: Material): void;
  patch(t: number, left: Point[], right: Point[], thick: number, mat: Material): unknown;
  strip(f: Field, pts: Point[], ww: number, dd: number, mat: Material, o?: RollShape): unknown;
  layer(f: Field, reach: number, mat: Material, top?: number, h?: number): unknown;
}

export const RAD = PI / 180, TAU = 2 * PI, CZ = -.11;
/** n angles round the neck, begun at the nape, where the seam of a closed roll is out of sight. */
export const ring = (n: number) => [...Array(n)].map((_, i) => (180 + i * 360 / n) % 360);
export const flip = (p: Point) => [-p[0], ...p.slice(1)], lerp = (a: Point, b: Point, t: number) => a.map((v, i) => mix(v, b[i], t));
/** the points of one side, for the side q */
export const mirror = (q: number, pts: Point[]) => pts.map(([x, y]) => [q * x, y]);
/** n numbers from a to b; a place moved k times along b. */
export const span = (n: number, a: number, b: number) => Array.from({ length: n }, (_, i) => n < 2 ? (a + b) / 2 : mix(a, b, i / (n - 1)));
export const plus = (a: Point, b: Point, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const tint = (col: Point, c: Point, k: number) => { for (let j = 0; j < 3; j++) col[j] = mix(col[j], c[j], k); };
export const dim = (col: Point, k: number) => { for (let j = 0; j < 3; j++) col[j] *= k; };
/** A colour made darker (k below 1) or paler (above 1). */
export const shade = (c: string, k: number) => '#' + [1, 3, 5].map(i => {
  const v = parseInt(c.slice(i, i + 2), 16);
  return Math.round(clamp(k > 1 ? mix(v, 255, k - 1) : v * k, 0, 255)).toString(16).padStart(2, '0');
}).join('');

// ---------------------------------------------------------------- cloth
/** Cloth with things drawn in it: `over(s, col)` may change its colour and its normal. */
export const stuff = (c: string, { over, ...o }: Stuff = {}): Cloth => {
  const m = cloth(c, o), p = m.paint;
  return over ? { ...m, paint: (s, col) => { p(s, col); over(s, col, m.c); } } : m;
};
/** Ribs that stand up, by the way round the neck (`n` of them), pressed into the light only. */
export const ribbed = (n: number, deep = .3): Overlay => (s, col) => {
  const a = atan2(s.x, s.z + .1), g = sin(n * a) * deep;
  s.nx += g * cos(a);
  s.nz -= g * sin(a);
  dim(col, .94 + .1 * cos(n * a));
};
/** Herringbone or plain tweed: columns of slanting threads, flecked. */
export const tweed = (o?: Tweed): Overlay | undefined => {
  if (!o) return; const { light = '#e8dcc4', bone = true, k = .5, size = .042 } = o, L = lin(light);
  return (s, col) => {
    const x = (abs(s.x) + .6 * max(0, -s.z)) / size, i = floor(x), f = x - i, up = i & 1 ? f : 1 - f;
    const t = bone ? sin((s.y / size * 2.4 + up * 1.5) * 2 * PI) : sin(x * 9) * sin(s.y / size * 9);
    const fl = sin(s.x * 211 + s.y * 97) * sin(s.y * 173 - s.x * 61);
    tint(col, L, k * step(-.5, .7, t) + (fl > .9 ? .22 : 0)); s.ny += t * .07;
  };
};
/** Fleece: little round curls side by side, each with its own light and a shade between them. */
export const fleece = (c: string, size = .03) => stuff(c, {
  deep: .5, low: .84, over: (s, col) => {
    const X = (s.x * .86 + s.y * .5) / size, Y = (s.y * .86 - s.x * .5) / size, Z = s.z / size, a = floor(X - .5), b = floor(Y - .5), d = floor(Z - .5);
    let m = 1e-6, u = 0, v = 0, w = 0;
    for (let i = 0; i < 8; i++) {
      const p = a + (i & 1), q = b + (i >> 1 & 1), r = d + (i >> 2), h = sin(p * 127.1 + q * 311.7 + r * 74.7) * 437.5, k = h - floor(h);
      const l = h * 7.3 - floor(h * 7.3), x = X - p - .25 - .5 * k, y = Y - q - .25 - .5 * l, z = Z - r - .5, e = x * x + y * y + z * z;
      const g = exp(-e * 7); m += g; u += x * g; v += y * g; w += z * g;
    }
    u /= m; v /= m; w /= m; s.nx += (u * .86 - v * .5) * .8; s.ny += (v * .86 + u * .5) * .8; s.nz += w * .4; dim(col, 1.03 - .5 * (u * u + v * v + w * w));
  }
});
/** Smooth hard cloth that shines: oilskin, nylon. */
export const slick = { gloss: .3, power: 16, rim: 1.1 };
/** Cloth with bands, piping and seams laid on. A mark: `q(x, y, z)` is how far from its middle line, `r` half its width, `h`
    how high it stands (less than nothing: a seam), `c` its colour. Drawn per pixel, so it costs no points and never cuts
    through. */
export function marked(P: { B: Point }, c: string, marks: Mark[] = [], { rib, ...o }: ClothLook & { rib?: Rib | false } = {}): Cloth {
  const base = cloth(c, o), { B } = P, M = marks.map(m => ({ flat: 4, h: m.r * .45, ...m, c: m.c ? lin(m.c) : null })), e = .0012;
  const high = (m: { q: Field; r: number; h: number; flat: number }, x: number, y: number, z: number) => {
    const t = m.q(x, y, z) / m.r;
    return t >= 1 ? 0 : m.h * (1 - t ** m.flat);
  };
  return {
    ...base, paint: (s, col) => {
      base.paint(s, col); const { x, y, z } = s; let gx = 0, gy = 0, gz = 0;
      for (const m of M) {
        const q = m.q(x, y, z) / m.r; if (q > 2.2) continue;
        if (m.c) {
          const k = step(1.03, .97, q), f = col[0] / base.c[0];
          for (let j = 0; j < 3; j++) col[j] = mix(col[j], m.c[j] * min(1, f), k);
        }
        const k = 1 - (m.h < 0 ? .22 * step(1.5, 0, q) : .3 * exp(-(((q - 1.12) / .28) ** 2))); for (let j = 0; j < 3; j++) col[j] *= k;
        if (q < 1.2) {
          const h = high(m, x, y, z);
          gx += (high(m, x + e, y, z) - h) / e;
          gy += (high(m, x, y + e, z) - h) / e;
          gz += (high(m, x, y, z + e) - h) / e;
        }
      }
      if (rib) {
        const [k, amp, wx, wy, wz] = rib(x, y, z, s);
        for (let j = 0; j < 3; j++) col[j] *= 1 + .16 * sin(k);
        const d = amp * cos(k);
        gx += d * wx;
        gy += d * wy;
        gz += d * wz;
      }
      if (gx || gy || gz) {
        const X = gx * B[0] + gy * B[3] + gz * B[6], Y = gx * B[1] + gy * B[4] + gz * B[7], Z = gx * B[2] + gy * B[5] + gz * B[8];
        const n = unit([s.nx - X, s.ny - Y, s.nz - Z]);
        s.nx = n[0];
        s.ny = n[1];
        s.nz = n[2];
      }
    }
  };
}
/** Ribs that run up and down, round the neck. */
export const upright = (P: { n: number }, each = .021, amp = .6): Rib => {
  const R = P.n + .04, K = floor(2 * PI * R / each);
  return (x, y, z) => { const a = atan2(x, z - CZ), r = hypot(x, z - CZ) || 1; return [K * a, amp, cos(a) * R / r, 0, -sin(a) * R / r]; };
};
export const stone = (c: string): Dyed => ({ c: lin(c), gloss: 1.2, power: 50, deep: .9, rim: 1.5 });
/** A thin ring of metal (or a frame) round a place, facing N. */
export const halo = (at: Point, r: number | Point, d: number, N = [0, 0, 1], n = 14) => {
  const X = unit(cross([0, 1, 0], N)), Y = cross(N, X), R = Array.isArray(r) ? r : [r, r];
  return roll(ring(n).map(a => [
    ...[0, 1, 2].map(j => at[j] + X[j] * sin(a * RAD) * R[0] + Y[j] * cos(a * RAD) * R[1]), d, d
  ]), { out: () => N, closed: true, n: 3, round: 10 });
};

// ---------------------------------------------------------------- the fitting room
/** A person who is being dressed: measures, places on the body, and the tools that lay cloth there. `t` is always how far a cloth stands off the skin. */
export function wearer(S: Made, put: Add, H: Add): Wearer {
  const { w, y = -.4 } = S.body, n = S.face.neck, throat = limb([[0, .1, -.1, n], [0, -.42, -.13, n * 1.12]]), W = detail.whole;
  const skin = W ? su(.14, trunk(S, W), throat) : su(.14, shoulders(S), throat);
  const off = (t: number): Field => (x, h, z) => skin(x, h, z) - t;
  const laid: [Mesh, Material][] = [];
  const P = {
    S, H, head: H, w, y, n, N: .125 + .75 * n, k: .4 + .6 * n / .172, skin, off, B: turn([0, S.pose?.body ?? 0, 0]), t: 0, inner: 0
  } as Wearer;
  const add = P.add = (m, mat) => { laid.push([m, mat]); P.map = null; return put(m, mat); }, b = P.bust = bust(S, add, skin);
  /** How far forward the clothes reach at a place, collars and all: what hair and beards lie on. */
  P.top = (x, h) => {
    const C = .03, W = 70, Q = 42, m = P.map ??= envelope(laid, C, W, Q), u = clamp(x / C + W / 2, 0, W - 2);
    const v = clamp((h + 1) / C, 0, Q - 2), i = floor(u), j = floor(v), a = m[j * W + i], b = m[j * W + i + 1], c = m[j * W + W + i];
    const d = m[j * W + W + i + 1]; return mix(mix(a, b, u - i), mix(c, d, u - i), v - j);
  };
  const at = (a: number, g: number, off = 0) => {
    const R = n + g, x = sin(a * RAD) * R, z = CZ + cos(a * RAD) * R;
    let q = .3;
    for (let i = 0; i < 160; i++) { const d = skin(x, q, z); if (d < 2e-4 || q < -1) break; q -= max(d * .9, 6e-4); }
    const s = slope(skin, x, q, z, .02);
    return [x + s[0] * off, q + s[1] * off, z + s[2] * off];
  };
  /** On a height beside the neck, `off` its skin. */
  const beside = (a: number, h: number, off: number) => {
    let R = n * .8;
    for (let i = 0; i < 40; i++) { const d = skin(sin(a * RAD) * R, h, CZ + cos(a * RAD) * R) - off; if (d > -1e-4 || R > n + .16) break; R -= d * .9; }
    return [sin(a * RAD) * R, h, CZ + cos(a * RAD) * R];
  };
  const side = at(90, .03)[1], arm = W ? armOf(S) : (h: number) => { const t = clamp((y - .12 - h) / .68, -.2, 1); return [w + .01 + t * .08, -.09 + t * .06]; };
  /** How far a point is from the seam of the sleeve: more than nothing on the arm. */
  const sleeve = (x: number, h: number) => abs(x) - (w - .055) + .045 * sin(PI * clamp((y + .06 - h) / .44)) - .12 * max(0, y - .38 - h);
  /** The way round a sleeve, as a length. */
  const about = (x: number, h: number, z: number) => { const [cx, cz] = arm(h); return atan2(z - cz, abs(x) - cx) * .17; };
  Object.assign(P, { at, beside, side, arm, sleeve, about });
  /** Thick cloth: the sleeve parted from the chest, two broad folds that pull from the arm, two in the bend of the elbow. */
  const worn = (f: Field): Field => {
    const T = (...p: Point[]) => limb(p.map(([x, dy, z, r = .004]) => [x, y + dy, z, r]), 4);
    const P: [Field, number, number][] = [
      [T([w - .125, -.09, .1, -.07], [w - .1, -.24, .13, -.02], [w - .07, -.46, .12, .012], [w - .045, -.72, .12, .014]), .075, .034],
      [T([w - .11, -.2, .14], [w - .2, -.29, .18, .007], [w - .32, -.33, .21, .002]), .06, .013],
      [T([w - .09, -.34, .12], [w - .2, -.45, .17, .007], [w - .34, -.5, .21, .002]), .06, .013],
      [T([w - .05, -.27, .09, .002], [w + .05, -.3, .1, .007], [w + .15, -.27, .02, .002]), .055, .013],
      [T([w - .03, -.43, .1, .002], [w + .07, -.41, .1, .008], [w + .19, -.45, .0, .002]), .05, .017],
      [T([w - .02, -.53, .1, .002], [w + .08, -.55, .1, .007], [w + .2, -.52, .0, .002]), .05, .013]
    ];
    const k = S.body.creased ? mix(.7, 1, S.body.creased) : 1;
    return P.reduce((g, [t, a, d]) => press(g, sym(t), a, d * k), f);
  };
  const ringAtNeck = (a: number, r: number, dy: number) => [sin(a * RAD) * r, y + dy, -.1 + cos(a * RAD) * r * .97];
  /** Lines sewn in or on: relief(x, y, z) is added to t. */
  const box = (reach: number, top = .3): Point => W ? [-reach - .2, min(W.hem, W.cuff) - .12, -.66, reach + .2, y + top, .66] : [-reach, y - .6, -.46, reach, y + top, .5];
  /** The jacket itself: thick, with round edges, open in front by `gap` ([dy, half width] upwards, below nought is shut) and round the neck. */
  function shell({ t = .05, gap, neck = n + .15, relief, mid = 0, soft = .028, under = -.02, h = .0135 }: Shell, mat: Material): Field {
    const g = curve(gap), f = worn(off(t));
    const F = (x: number, yy: number, z: number) => {
      let d = f(x, yy, z);
      if (W && yy < FORK + .08) { // below the trunk a coat is empty: the legs are seen in it
        const wall = max(d, -d - .075), r = max(abs(x - mid) - g(yy - y), -.12 - z); return d > .16 ? d : max(wall, -r);
      }
      if (d > .16 || d < -.16) return d; if (relief) d -= relief(x, yy, z); const q = yy - y, e = g(q), k = (g(q + .02) - e) / .02;
      let r = max((abs(x - mid) - e) / sqrt(1 + k * k), -.12 - z);
      r = min(r, max(hypot(x, (z + .13) * .95) - neck, .1 - q));
      const c = min(-r, d + t - under), m = soft - abs(d - c); return max(d, c) + (m > 0 ? m * m / soft * .25 : 0);
    };
    add(nets(F, box(w + .35, .38), W ? h * 1.6 : h), { ...mat, hole: (x, yy, z) => yy > y + .1 && hypot(x, (z + .13) * .95) < neck - .035 }); P.t = t; return F;
  }
  /** Where a ring round the neck meets a field, by the way round and a height that may fall to the front. */
  const girdle = (f: Field, high: (z: number) => number, m = 16): Point[] => [...Array(m)].map((_, i) => {
    const a = i / m * 2 * PI;
    let r = .03, p: Point = [];
    for (let k = 0; k < 30; k++) { p = [sin(a) * r, 0, -.12 + cos(a) * r]; p[1] = y + high(p[2]); r -= f(...p) * .85; }
    return p;
  });
  /** A roll of cloth lying in a ring on a field. */
  const loop = (f: Field, high: (z: number) => number, wide: number, thick: number, mat: Material, o: { up?: number } = {}) =>
    add(roll(girdle(f, high).map(p => [...p, wide, thick]), {
      out: p => {
        const s = slopeAt(f, p, .03);
        return o.up ? unit([s[0], s[1] * o.up, s[2]]) : s;
      }, closed: true, n: 5, round: 18, square: 2.6
    }), mat);
  /** A flat thick piece from an inner to an outer edge: rows [inner, outer, thickness, rest], rest 1 lies on `f`, 0 only
      keeps out of it. A row that ends at the nape goes on down the other side. */
  function lay3(f: Field, rows: Edge[], mat: Material, {
    across = 26, per = 9, slack = .05, lift = .0, lump = 0, plump, calm = 10, arch = 0, whole = true, side
  }: Lay3 = {}) {
    const cnt = max(3, floor(per * detail.q + .5)), I = smooth(rows.map(p => p[0]), cnt), O = smooth(rows.map(p => p[1]), cnt);
    const E = smooth(rows.map(p => [...(p[4] ?? [0, 0, 0]), p[2], p[3]]), cnt);
    const R = I.map((p, j) => [...p, ...O[j], E[j][3], E[j][4], ...E[j].slice(0, 3)]);
    const nu = max(10, floor(across * detail.q / 2 + .5) * 2), m = nu / 2;
    const make = (L: Point[]) => {
      const last = L.length - 1;
      const C = L.map((r, j) => [...Array(m + 1)].map((_, i) => {
        const u = i / m, bow = arch * sin(PI * min(1, u * 1.4)), rest = r[7] < 0 ? -r[7] * step(.45, 1, u) : r[7];
        let p = [0, 1, 2].map(k => mix(r[k], r[k + 3], u) + r[k + 8] * sin(PI * u));
        const th = r[6] * .5 + lift + bow * max(0, r[7]) - (r[7] < 0 ? slack * -r[7] * step(.65, .1, u) * step(.05, -.05, p[2]) : 0);
        for (let k = 0; k < 3; k++) {
          const d = f(...p) - th, z = d < 0 ? d : d * rest;
          if (z) { const s = slopeAt(f, p, .02); p = [p[0] - s[0] * z, p[1] - s[1] * z * (rest ? 1 : .5), p[2] - s[2] * z]; }
        }
        return p;
      }));
      // stroked smooth where it goes round the neck, as a thumb would
      const thumb = (n: number) => {
        while (n--) {
          const D = C.map(a => a.map(p => p.slice()));
          for (let j = 0; j <= last; j++) {
            const e = min(1, abs(L[j][7] - 1)), end = !j || j === last;
            if (e > .01) for (let i = 0; i <= m; i++) for (let q = 0; q < 3; q++) {
              const side = i && i < m ? (D[j][i - 1][q] + D[j][i + 1][q]) / 2 : D[j][i][q], c = end ? side : (D[j - 1][i][q] + D[j + 1][i][q]) / 2;
              C[j][i][q] = mix(D[j][i][q], i && i < m ? (c + side) / 2 : c, .6 * e);
            }
          }
        }
      };
      thumb(calm);
      if (calm) L.forEach((r, j) => {
        if (r[7] < 0) for (let i = 0; i <= m; i++) {
          const p = C[j][i], u = i / m, d = f(...p) - r[6] * .5 - lift + slack * -r[7] * step(.65, .1, u) * step(.05, -.05, p[2]);
          if (d < 0) { const q = slopeAt(f, p, .02); C[j][i] = [p[0] - q[0] * d, p[1] - q[1] * d * .6, p[2] - q[2] * d]; }
        }
      });
      if (calm > 2) thumb(2);
      const nrm = (j: number, i: number) => {
        const a = C[max(0, j - 1)][i], c = C[min(last, j + 1)][i], d = C[j][max(0, i - 1)], e = C[j][min(m, i + 1)];
        return unit(cross([c[0] - a[0], c[1] - a[1], c[2] - a[2]], [e[0] - d[0], e[1] - d[1], e[2] - d[2]]));
      };
      const at0 = nrm(1, m >> 1), sg = sign(dot(at0, slopeAt(f, C[1][m >> 1], .02))) || 1;
      const half = L.map((r, j) => {
        const a = C[j];
        let l = 0;
        for (let i = 0; i < m; i++) l += hypot(a[i + 1][0] - a[i][0], a[i + 1][1] - a[i][1], a[i + 1][2] - a[i][2]);
        return l;
      });
      const M = sheet(nu, last, (_, v, i, j) => {
        const k = i % nu, u = k <= m ? k : nu - k, top = k === 0 || k === m ? 0 : k < m ? 1 : -1, e = min(1, min(j, last - j) / 3);
        const th = L[j][6] * .5, t = u / m, edge = plump ? min(1, min(t, 1 - t) * 2) ** .8 : min(1, min(t, 1 - t) * half[j] / th);
        const N = nrm(j, u), p = C[j][u], hh = th * sqrt(max(0, 1 - (1 - edge) ** 2)) * sqrt(max(.02, 1 - (1 - e) ** 2));
        const z = sg * top
          * (hh + (lump && top > 0 ? lump * hh / th
            * (.8 * sin(p[0] * 21 + p[2] * 15 + 2) * sin(p[1] * 25 + 1) + .2 * sin(p[0] * 37 + p[1] * 21) * sin(p[1] * 42 - p[2] * 30))
            : 0));
        return [p[0] + N[0] * z, p[1] + N[1] * z, p[2] + N[2] * z];
      }, true);
      const o = (last >> 1) * (nu + 1) + (m >> 1), N = nrm(last >> 1, m >> 1);
      if (sg * (M.n[o * 3] * N[0] + M.n[o * 3 + 1] * N[1] + M.n[o * 3 + 2] * N[2]) < 0) {
        for (let i = 0; i < M.n.length; i++) M.n[i] *= -1;
        for (let i = 0; i < M.t.length; i += 3) { const s = M.t[i]; M.t[i] = M.t[i + 1]; M.t[i + 1] = s; }
      }
      add(M, { ...mat, twoSided: true });
    };
    const flip = (L: Point[]) => L.map(r => r.map((v, k) => k === 0 || k === 3 || k === 8 ? -v : v));
    if (whole) make([...R, ...flip(R).slice(0, -1).reverse()]); else for (const q of side ? [side] : [-1, 1]) make(q > 0 ? R : flip(R));
  }
  /** A point on the front of a field. */
  const on = (f: Field): (x: number, dy: number) => Point => { const z = front(f); return (x, dy) => { const h = W && dy <= -.6 ? W.hem + .01 : y + dy; return [x, h, z(x, h)]; }; };
  /** A round button with a rim. */
  function stud(f: Field, x: number, dy: number, r: number, mat: Material = brass) {
    const p = [x, y + dy, front(f)(x, y + dy)], Z = slopeAt(f, p, .03), X = unit(cross([0, 1, 0], Z)), Y = cross(Z, X);
    const H = curve([[0, .42], [.5, .4], [.72, .62], [.9, .5], [1, -.3]]);
    add(sheet(20, 9, (u, v) => {
      const a = u * 2 * PI, h = H(v) * r, q = v * r;
      return [0, 1, 2].map(j => p[j] + X[j] * cos(a) * q + Y[j] * sin(a) * q + Z[j] * h);
    }, true), { twoSided: true, ...mat });
  }
  /** A sewn-on patch: corners as [x, dy], left edge and right edge downwards. */
  const patch = (t: number, left: Point[], right: Point[], thick: number, mat: Material) =>
    b.piece(0, left.map(([a, c]) => [a, y + c]), right.map(([a, c]) => [a, y + c]), thick, { ...mat }, false, off(t - thick * .35));
  /** A strip along a line on the front, as [x, dy]. */
  const strip = (f: Field, pts: Point[], ww: number, dd: number, mat: Material, o: RollShape = {}) => {
    const P = on(f);
    return add(roll(smooth(pts, 4).map(([a, c]) => [...P(a, c), ww, dd]), { out: p => slopeAt(f, p, .02), n: 1, round: 10, ...o }), mat);
  };
  /** How far a point is from the line where the sleeve is set in (below nought: on the body). */
  const armhole = (x: number, yy: number) => abs(x) - (w - .07) - .1 * max(0, y - .0 - yy) + .22 * max(0, yy - y - .06);
  Object.assign(P, {
    worn, ring: ringAtNeck, shell, girdle, loop, lay3, on, stud, patch, strip, armhole, box,
    layer: (f: Field, reach: number, mat: Material, top?: number, h = .0135) => {
      if (!W) return add(nets(f, box(reach, top), h), mat);
      const { hem } = W; W.hem = max(hem, W.under); near.id++;
      try { return add(nets(f, box(reach, top), h * 1.5), mat); } finally { W.hem = hem; near.id++; }
    }
  });
  return P;
}
/** The front of all that is worn, as a map of depths: made from the points themselves, then spread a little so that nothing pokes through between them. */
function envelope(laid: [Mesh, Material][], C: number, W: number, Q: number) {
  let m = new Float32Array(W * Q).fill(-1);
  for (const [{ p }, { hole }] of laid) for (let i = 0; i < p.length; i += 3) {
    const u = Math.round(p[i] / C + W / 2), v = Math.round((p[i + 1] + 1) / C);
    if (u >= 0 && v >= 0 && u < W && v < Q && p[i + 2] > m[v * W + u] && !(hole && hole(p[i], p[i + 1], p[i + 2]))) m[v * W + u] = p[i + 2];
  }
  for (const soft of [0, 1]) {
    const o = m;
    m = o.map((c, q) => {
      let a = c, s = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const e = o[q + j * W + i] ?? -1; a = max(a, e); s += max(-.3, e); }
      return soft ? max(c, s / 9) : a;
    });
  }
  return m;
}
/** Cloth folded over a line and lying on `field`: rows of two or three places [x, y, z] from the inner edge to the outer
    one, from the viewer's right round the back to the left. */
export function leaf(field: Field, half: Point[][], thick: number, { n = 7, m = 30, off = .003, blunt = 4, whole }: {
  n?: number; m?: number; off?: number; blunt?: number; whole?: boolean
} = {}) {
  const rows = whole ? half : [...half, ...half.slice(0, half[half.length - 1].every(p => abs(p[0]) < 1e-3) ? -1 : undefined).reverse().map(r => r.map(flip))];
  const L = smooth(rows.map(r => r.flat()), n), last = L.length - 1, three = L[0].length > 6;
  return sheet(m, last, (u, v, i, j) => {
    const r = L[j], w = u * 2 * PI, t = .5 - .5 * cos(w), s = sin(w), q = sign(s) * abs(s) ** .45;
    const e = min(1, (min(j, last - j) + .4) / blunt), h = thick * .5 * (1 + q * sqrt(e * (2 - e)));
    const p = [0, 1, 2].map(k => three ? r[k] * (1 - t) * (1 - 2 * t) + r[3 + k] * 4 * t * (1 - t) + r[6 + k] * t * (2 * t - 1) : mix(r[k], r[3 + k], t));
    for (let k = 0; k < 3; k++) {
      const d = field(...p) - off;
      if (d < 0) { const N = slopeAt(field, p, .02); for (let c = 0; c < 3; c++) p[c] -= N[c] * d; }
    }
    const N = slopeAt(field, p, .03); return p.map((x, k) => x + N[k] * h);
  }, true);
}

// ---------------------------------------------------------------- the numbers of the balls
const line = (x: number, y: number, a: number, b: number, c: number, d: number) => {
  const u = c - a, v = d - b, t = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v));
  return hypot(x - a - u * t, y - b - v * t);
};
/** Part of a circle, from one angle to another, against the clock, in degrees. */
const arc = (x: number, y: number, cx: number, cy: number, r: number, a: number, b: number) => {
  x -= cx;
  y -= cy;
  let q = atan2(y, x) / RAD;
  while (q < a) q += 360;
  if (q <= b) return abs(hypot(x, y) - r);
  return min(hypot(x - r * cos(a * RAD), y - r * sin(a * RAD)), hypot(x - r * cos(b * RAD), y - r * sin(b * RAD)));
};
const digits: Relief[] = [
  (x, y) => min(line(x, y, -.27, -.23, -.27, .23), line(x, y, .27, -.23, .27, .23), arc(x, y, 0, .23, .27, 0, 180), arc(x, y, 0, -.23, .27, 180, 360)),
  (x, y) => min(line(x, y, -.17, .3, .05, .5), line(x, y, .05, .5, .05, -.5)),
  (x, y) => min(arc(x, y, 0, .22, .28, -28, 170), line(x, y, .247, .09, -.28, -.5), line(x, y, -.28, -.5, .3, -.5)),
  (x, y) => min(arc(x, y, 0, .25, .25, -90, 155), arc(x, y, 0, -.23, .28, -155, 90)),
  (x, y) => min(line(x, y, .12, -.5, .12, .5), line(x, y, .12, .5, -.33, -.2), line(x, y, -.33, -.2, .34, -.2)),
  (x, y) => min(line(x, y, .26, .5, -.2, .5), line(x, y, -.2, .5, -.24, .07), arc(x, y, -.02, -.19, .31, -140, 135)),
  (x, y) => min(abs(hypot(x, y + .2) - .3), line(x, y, -.29, -.1, .12, .54)),
  (x, y) => min(line(x, y, -.32, .48, .34, .48), line(x, y, .34, .48, -.08, -.52)),
  (x, y) => min(abs(hypot(x, y - .26) - .24), abs(hypot(x, y + .22) - .29)),
  (x, y) => digits[6](-x, -y)
];
/** How far a place is from the strokes of a number, the number one unit high. */
const number = (n: number, x: number, y: number) =>
  n < 10 ? digits[n](x, y) : min(digits[1](x * 1.12 + .36, y * 1.12), digits[n - 10](x * 1.12 - .26, y * 1.12)) / 1.12;
const ballColours = ['#fbf4e6', '#e8b21e', '#2356a8', '#c8282c', '#5a2f86', '#e8742a', '#1f7a4a', '#8c1f2e', '#1d1a20'];
/** The face of ball `n`: a plain one has its colour all over, a striped one a band across the middle, both a pale disc with the number. */
export const ballSkin = (n: number) => {
  const c = lin(ballColours[n > 8 ? n - 8 : n]), pale = lin('#fbf4e6'), ink = lin('#1c1216'), R = n > 8 ? .56 : .62;
  return {
    gloss: .14, power: 60, deep: .4, twoSided: true, paint: (s: Sample, col: Point) => {
      const q = s.v, a = s.u * 2 * PI, x = cos(a) * q, y = sin(a) * q, disc = step(R + .02, R - .02, q);
      const k = n > 8 ? step(.68, .64, abs(y)) : n ? 1 : 0, w = n > 9 ? .098 : .112;
      const t = step(w + .03, w - .01, number(n, x / .72, y / .72)) * disc;
      for (let j = 0; j < 3; j++) col[j] = mix(mix(mix(pale[j], c[j], k), pale[j], disc), ink[j], t);
    }
  };
};
/** A domed disc whose u, v are the way round and the way out. */
export const numbered = (p: Point, r: number, look: Point, n: number, flat: boolean = true) => {
  const N = unit(look), X = unit(cross([0, 1, 0], N)), Y = cross(N, X);
  return sheet(44, 14, (u, v) => {
    const a = u * 2 * PI, q = v * r, h = flat ? .008 + .4 * (sqrt(r * r * 2.2 - q * q) - r * .9) : sqrt(max(0, r * r - q * q)) * .8;
    return [0, 1, 2].map(j => p[j] + X[j] * cos(a) * q + Y[j] * sin(a) * q + N[j] * h);
  }, true);
};

// ================================================================
// The wardrobe as data: a person wears a list of parts, and every part is `part(F, options)`, where F is the person being dressed (see `wearer` in fabric.ts).

/** Lays one thing on a person. Each takes options of its own. */
type Part = (F: Wearer, o: never) => unknown;
type Kind = 'top' | 'coat' | 'with' | 'hat' | 'hair' | 'beard' | 'glasses' | 'ear' | 'eye' | 'pin';
type Rack = Record<Kind, Record<string, Part>>;
/** A part by its name, with its options, or several of them. */
type Named = [name: string, options?: object];
type Worn = string | Named | (string | Named)[];
export type Wear = Partial<Record<Kind, Worn>>;

/** Everything there is to wear, kind by kind in the order it is put on. `stock` fills it. */
export const wardrobe: Rack = { top: {}, coat: {}, with: {}, hat: {}, hair: {}, beard: {}, glasses: {}, ear: {}, eye: {}, pin: {} };
/** Hangs more parts in the wardrobe: { coat: { name: part }, hair: ... }. A name can be given only once. */
export function stock(parts: Partial<Rack>) {
  for (const kind of Object.keys(parts) as Kind[]) for (const [name, part] of Object.entries(parts[kind]!)) {
    if (wardrobe[kind][name]) throw Error(`two parts are called ${kind}.${name}`);
    wardrobe[kind][name] = part;
  }
}

/** Whoever was dressed last, so that what is worn below can be cut to the same measures. */
export const fitting: { last?: Wearer } = {};

/** What the camera can never see: the backs of clothes, neck and skull. They only cost light and memory. */
export const seen = (m: Mesh): Mesh => {
  const { p, n, t } = m, T: number[] = [];
  for (let i = 0; i < t.length; i += 3) {
    let z = -9, f = -9;
    for (let k = 0; k < 3; k++) { const o = t[i + k] * 3; z = Math.max(z, p[o + 2]); f = Math.max(f, n[o + 2]); }
    if (z > -.2 || f > -.25) T.push(t[i], t[i + 1], t[i + 2]);
  }
  if (T.length === t.length) return m;
  const at = new Map<number, number>(), keep: number[] = [];
  for (let i = 0; i < T.length; i++) { let q = at.get(T[i]); if (q === undefined) { at.set(T[i], q = keep.length); keep.push(T[i]); } T[i] = q; }
  const pick = (A: Float32Array, w: number) => {
    const B = new Float32Array(keep.length * w);
    keep.forEach((o, i) => { for (let k = 0; k < w; k++) B[i * w + k] = A[o * w + k]; });
    return B;
  };
  return { ...m, p: pick(p, 3), n: pick(n, 3), uv: m.uv && pick(m.uv, 2), t: new Uint32Array(T) };
};
/** Leaves the backs out of all that is not seen from both sides, for a person dressed by hand. */
export const trimmed = (items: Item[]) => { for (const i of items) if (!i.mat.twoSided && !i.mat.eye) Object.assign(i, seen(i)); };

/** Whether such a coat shows a bare neck and chest, so that they must be sculpted. */
const bares = (name: string, { under }: { under?: string | { tee?: string } } = {}) =>
  under && typeof under !== 'string' ? !!under.tee : !['lounge', 'overdue', 'frontrow'].includes(name);
/** One part or several: a pair of a name and an object is one part with its options. */
const isNamed = (v: Named | (string | Named)[]): v is Named => typeof v[0] === 'string' && (v.length === 1 || typeof v[1] === 'object' && !Array.isArray(v[1]));
const list = (v?: Worn): Named[] => v === undefined ? [] : typeof v === 'string' ? [[v]] : isNamed(v) ? [v] : v.map(e => typeof e === 'string' ? [e] : e);
/**
 * The person S in these clothes: wear = { top: 'crew', coat: ['shop', { c: '#176a63' }], with: ['jet', ['badge', { n: 3 }]], hat, hair, beard,
 * glasses, ear, eye, pin }.
 * The parts are looked up when the person is made, so the themes may be loaded in any order.
 */
export function dressed<P extends Omit<Person, keyof Skin>>(S: P, wear: Wear): P & { wear: Wear } {
  const on = (Object.keys(wardrobe) as Kind[]).flatMap(kind => list(wear[kind]).map(([name, o]) => ({ kind, name, o })));
  const worn = (...names: string[]) => on.some(({ name }) => names.includes(name));
  const up = worn('hijab', 'hood');
  // a bare skull is rounder on top than one that hair or a hat will cover
  const face = !wear.hat && worn('bald') ? {
    ...S.face, shape: [...(S.face.shape ?? [[0, 1]]).filter(([y]) => y < .6), [.64, 1], [.84, 1.07], [1, 1.24]]
  } : S.face;
  return {
    ...S, wear, face, open: S.open || on.some(({ kind, name, o }) => kind === 'coat' && bares(name, o)), tall: S.tall ?? 7 / 6,
    after(items) {
      for (const i of items) { if (i.head && this.through) i.mat = this.through(i.mat); if (i.mat.throat && !i.mat.twoSided) Object.assign(i, seen(i)); }
    },
    dress(add, H, me) {
      const trim = (put: Add): Add => (m, mat) => put(mat.twoSided ? m : seen(m), mat), F = wearer(me, trim(add), trim(H));
      fitting.last = F;
      F.covered = up; // a hood or a headscarf: no second hood under it
      for (const { kind, name, o } of on) { const part = wardrobe[kind][name]; if (!part) throw Error(`no ${kind}.${name}`); part(F, o as never); }
    }
  };
}
