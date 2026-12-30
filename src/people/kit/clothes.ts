// Everything but hair and hats: first what is worn with a top or held (ties, chains, pins, straps, a cue), then tops, then coats.
import type { Add, Cloth, ClothLook, Field, Hole, Material, Mesh, Point, Relief, Sample } from '../types';
import type { Edge, Lay3, Mark, Rib, Tweed, Wearer } from './fabric';
import { abs, sin, cos, PI, max, min, sqrt, hypot, exp, floor, atan2, mix, step, unit, cross, curve, limb, su, sym, front, slope, slopeAt, settle, smooth, nets, sheet, ringAt, roll, orb, lin, detail, near } from '../engine/clay';
import { WRIST, armBones } from '../engine/whole';
import { cloth, brass, bust, maple, fist } from '../engine/figure';
import { RAD, CZ, ring, lerp, tint, dim, shade, stuff, ribbed, tweed, fleece, slick, marked, upright, stone, halo, leaf, ballSkin, numbered } from './fabric';

export interface Pattern { c?: string; stripe?: string; dots?: string }
export type Bow = Pattern & { t?: number; kind?: keyof typeof bows; size?: number };
export interface Badge { n?: number; x?: number; y?: number; r?: number; t?: number; look?: Point; metal?: Material }
interface Cue { a?: Point; b?: Point; light?: string; r?: number; butt?: number }
interface Grip {
  at?: Point; side?: number; size?: number; sleeve: string; low?: number; cuff?: number; glove?: string; leather?: Material; blush?: number;
  lean?: number; top?: number; light?: string;
}

const stripesOf = (gap: number, r: number, c: string, lean = .6): Mark => ({
  q: (x, y) => {
    const v = (y + lean * x) / gap;
    return abs(v - floor(v) - .5) * gap / hypot(1, lean);
  }, r, h: .0015, c
});
const dotsOf = (gap: number, r: number, c: string): Mark => ({
  q: (x, y) => {
    const a = (x + y) / gap, b = (x - y) / gap;
    return hypot(a - floor(a) - .5, b - floor(b) - .5) * gap * .7;
  }, r, h: .0015, c
});
const patterned = (F: Wearer, { c, stripe, dots }: Pattern & { c: string }, o?: ClothLook, gap = .075) => marked(F, c, [
  ...(stripe ? [stripesOf(gap, .011, stripe)] : []), ...(dots ? [dotsOf(.034, .0062, dots)] : [])
], { gloss: .1, power: 12, low: .95, ...o });
/** Where a tie is knotted: under the fold of the collar. */
const knotAt = (F: Wearer, t: number) => { const y = F.side - .155; return [0, y, F.beside(0, y, t + .004)[2] + .006]; };
export function tie(F: Wearer, { c = '#8e1f35', stripe, dots, t = F.inner + .014, wide = 1.15 }: Pattern & { t?: number; wide?: number } = {}) {
  const k = { c, stripe, dots }, [, y, z] = knotAt(F, t), m = patterned(F, k), W = [[0, .03], [-.08, .036], [-.25, .046], [-.5, .058], [-.75, .064]];
  F.bust.piece(t - .006, W.map(([h, w]) => [-w * wide, y - .03 + h]), W.map(([h, w]) => [w * wide + .003, y - .03 + h]), .024, m, false, F.skin);
  F.add(roll([
    [0, y + .036, z + .012, .043], [0, y + .022, z + .02, .045], [0, y - .012, z + .024, .036], [0, y - .04, z + .018, .028]
  ].map(p => [p[0], p[1], p[2], p[3] * wide, .022]), { n: 6, round: 24, square: 3 }), patterned(F, k, {}, .06));
}
/** Bow ties, each folded in its own way: rows of [how far out, half the height], how far the wings hang and how deep they are pleated. */
const bows: Record<'classic' | 'butterfly' | 'floppy', { w: Point[]; sag?: number; tails?: boolean }> = {
  classic: { w: [[.012, .034], [.05, .046], [.1, .067], [.145, .076], [.158, .068]] },
  butterfly: { w: [[.012, .03], [.05, .052], [.1, .088], [.15, .108], [.172, .1]], sag: .008 },
  floppy: { w: [[.012, .028], [.05, .05], [.095, .07], [.135, .068], [.15, .05]], sag: .055, tails: true },
};
/** A bow tie. `kind`: classic, butterfly, floppy. */
export function bow(F: Wearer, { c = '#27335c', stripe, dots, t = F.inner + .014, kind = 'classic', size = min(1, .35 + .72 * F.k) }: Bow = {}) {
  const B = bows[kind], [, y, z] = knotAt(F, t), m = patterned(F, { c, stripe, dots }, {}, .05);
  const dark = { ...m, paint: (s: Sample, col: Point) => { m.paint(s, col); for (let j = 0; j < 3; j++) col[j] *= .66; } };
  const f = front(F.off(t + .032));
  const at = (q: number, x: number, h: number, d: number) => {
    const X = q * x * size, Y = y + h * size + (.03 * x - (B.sag ?? 0) * (x / .15) ** 2) * size;
    return [X, Y, max(z + .024 - x * .25 + .02 * sin(x * 20), x < .06 ? 0 : f(X, Y - .06 * size)) + d];
  };
  for (const q of [-1, 1]) {
    F.add(roll(B.w.map(([x, r]) => [...at(q, x, 0, 0), r * size, .017]), { out: () => [q * .3, 0, 1], n: 6, round: 26, square: 4, blunt: .4 }), m);
    for (const [a, b] of [[.016, .034], [-.014, -.03]])
      F.add(roll([[.03, a * .6, .005], [.07, a, .007], [.115, b, .003]].map(([x, h, r]) => [...at(q, x, h, .017), r, .005]), { n: 5, round: 10 }), dark);
    if (B.tails)
      F.add(roll([
        [.012, -.02, .016], [.035, -.08, .03], [.06, -.155, .04], [.07, -.2, .034]
      ].map(([x, h, r]) => [q * x * size, y + h * size, f(q * x * size, y + h * size) - .02, r * size, .011]), { n: 5, round: 18, square: 4, blunt: .4 }), m);
  }
  F.add(roll([[.037, .024, .024], [0, .028, .034], [-.037, .025, .024]].map(([h, w, d]) =>
    [0, y + h * size, z + d + .012, w * size, .02]), { n: 6, round: 22, square: 3 }), m);
}
/** A chain with a stone (`gem`), or `kind: 'pearls'`: a string of them. `t` is what it lies on; `tucked`: it comes out from under a roll-neck. */
export function necklace(F: Wearer, { metal = brass, gem = '#c8102e', t = F.inner + .012, drop = .16, kind = 'drop', tucked }: {
  metal?: Material; gem?: string; t?: number; drop?: number; kind?: 'drop' | 'pearls'; tucked?: boolean
} = {}) {
  const over = F.off(t), z = front(over), top = F.at(62, .034, t), y1 = F.at(0, .036)[1] - drop * .75, pts = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 7 - 1, x = u * abs(top[0]), y = mix(y1, top[1], abs(u) ** 1.35);
    pts.push([x, y, z(x, y) + .004]);
  }
  const back = (q: number) => [100, 140].map(a => { const p = F.at(a, .034 * .9, t + .004); return [q * p[0], p[1], p[2]]; });
  const line = [...back(-1).reverse(), ...pts, ...back(1)].filter(p => !tucked || p[1] < F.side - .066 - .055 * cos(atan2(p[0], p[2] - CZ)));
  const Z = max(z(0, y1), z(0, y1 - .06));
  if (kind === 'pearls') {
    const L = smooth(line, 8);
    let d = 0;
    for (let i = 1; i < L.length; i++) {
      d += hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1], L[i][2] - L[i - 1][2]);
      if (d > .03) {
        d = 0;
        F.add(orb([L[i][0], L[i][1], L[i][2] + .008], [.0155, .0155, .0155], 14, 9), { c: lin('#f3e8dc'), gloss: .8, power: 30, deep: .5, rim: 1.2 });
      }
    }
    return;
  }
  F.add(roll(line.map(p => [...p, .006, .006]), { n: 3, round: 8 }), metal);
  F.add(orb([0, y1 - .036, Z + .014], [.031, .036, .022], 24, 16), stone(gem)); F.add(halo([0, y1 - .036, Z + .008], [.034, .039], .0095), metal);
}
/** Where an earring hangs. */
const lobe = ({ S }: Wearer, q: number, at?: Point) => { const [x, y, z] = at ?? [(S.face.earX ?? S.face.w - .012) + .027, .338, .026]; return [q * x, y, z]; };
export function studs(F: Wearer, { c, r = .017, at }: { c?: string; r?: number; at?: Point } = {}) {
  const H = F.head, m = c ? stone(c) : brass;
  for (const q of [-1, 1]) {
    const p = lobe(F, q, at);
    H(orb(p, [r, r, r * .8], 18, 12), m);
    if (c) H(halo([p[0], p[1], p[2] + .002], r * 1.05, r * .22), brass);
  }
}
export function hoops(F: Wearer, { c, r = .034, thick = .0085, at }: { c?: string; r?: number; thick?: number; at?: Point } = {}) {
  const H = F.head;
  for (const q of [-1, 1]) {
    const p = lobe(F, q, at);
    H(halo([p[0] + q * .004, p[1] - r * .8, p[2] + .006], r, thick, unit([q * .45, 0, 1]), 16), c ? { ...brass, c: lin(c) } : brass);
  }
}
/** Straps over a shirt, with a brass slide. */
export function suspenders(F: Wearer, {
  c: body = '#7a2130', edge = '#d8b27a', t = F.inner + .014, x = .37
}: { c?: string; edge?: string; t?: number; x?: number } = {}) {
  const over = F.bust.worn(F.off(t - .014)), z = front(over), X = max(F.w * x, F.n + .12), m = cloth(body, { low: .85 });
  const E = edge && lin(edge);
  const P = [
    [X * .86, -.98], [X * .9, -.8], [X * .95, -.6], [X, -.45], [X * 1.02, -.34], [X * 1.02, -.27]
  ].map(([a, b]) => [a, b + F.y + .38]).map(([a, b]) => [a, b, z(a, b)]);
  for (const k of [.02, -.06, -.14, -.22]) P.push([X * (1 - .25 * max(0, -k)), F.at(90, X - F.n)[1] + (k < -.1 ? -.03 : .02), k - .02]);
  for (const q of [-1, 1]) {
    const K = smooth(P, 4).map(p => [...settle(over, [q * p[0], p[1], p[2]], .006), .036, .0095]);
    F.add(roll(K, { out: p => slopeAt(over, p, .03), n: 1, round: 16, square: 4 }), {
      ...m, paint: (s, col) => {
        m.paint(s, col);
        if (!E) return;
        const a = abs(cos(ringAt(s.u))), k = step(.5, .56, a) * step(.8, .74, a), f = col[0] / m.c[0];
        for (let j = 0; j < 3; j++) col[j] = mix(col[j], E[j] * f, k);
      }
    });
    const h = F.y - .06, a = q * X * .985, N = slope(over, a, h, z(a, h), .03);
    F.add(roll([[-1, -.7], [-1, .7], [-.8, 1], [.8, 1], [1, .7], [1, -.7], [.8, -1], [-.8, -1]].map(([u, v]) => {
      const px = a + u * .046, py = h + v * .029;
      return [px, py, z(px, py) + .017, .0105, .009];
    }), { out: () => N, closed: true, n: 3, round: 10 }), brass);
  }
}
/** A glass for one eye, on a cord to the chest. */
export function monocle(F: Wearer, { metal = brass, cord = '#1f1a1e', eye = 1, t = F.t + .006, r = .094, to = .36 }: {
  metal?: Material; cord?: string; eye?: number; t?: number; r?: number; to?: number
} = {}) {
  const { S, head: H } = F, e = S.eye, X = eye * e.x, Y = e.y + .004;
  const zs = ring(16).map(a => S.zf(X + sin(a * RAD) * r, Y + cos(a * RAD) * r) || 0), z = max(...zs.map(v => min(v, .37))) + .004;
  const tilt = eye * .22, N = unit([tilt, 0, 1]), rim = [X, Y, z - .012];
  H(halo(rim, r, .0085, N, 18), metal); const g = [X + eye * r * .96, Y - r * .4, z - .035], w = front(F.off(t)), bx = eye * F.w * to, by = F.y - .1;
  H(halo([g[0] + eye * .008, g[1] - .006, g[2]], .011, .004), metal);
  H(roll([
    [g[0] + eye * .01, g[1] - .016, g[2]], [eye * .262, .22, .21], [eye * .272, .02, .2], [eye * .25, -.17, max(.16, w(eye * .25, -.17) + .03)],
    [bx * 1.05, by + .06, w(bx * 1.05, by + .06) + .012], [bx, by, w(bx, by) + .008]
  ].map(p => [...p, .0058, .0058]), { n: 7, round: 8 }), cloth(cord, { low: 1, gloss: .2, power: 14 }));
  H(orb([bx, by, w(bx, by) + .008], [.014, .014, .009], 16, 10), metal);
  H(roll([-62, -44, -26].map(a => [X + sin(a * RAD) * r * .8, Y + cos(a * RAD) * r * .8, z + .004, .005, .003]), { out: () => N, n: 4, round: 8 }), {
    c: [.95, .97, 1], gloss: .6, power: 30, deep: 0, bare: .9, noShadow: true
  });
}

/** The club's round pin with the number of a ball, 0 (the cue ball) to 15, turned to the viewer: `x`, `y` on the chest, `t` what it is pinned to. */
export function badge(F: Wearer, { n = 8, x = F.w * .58, y = F.y - .03, r = .066, t = F.t + .012, look = [0, 0, 1], metal = brass }: Badge = {}) {
  const over = F.bust.worn(F.off(t));
  const z = max(front(over)(x, y), ...[[0, 0], [.8, 0], [-.8, 0], [0, .8], [0, -.8]].map(([a, b]) => F.top(x + a * r, y + b * r))) + r * .22;
  const n0 = slope(over, x, y, z, .05), N = unit([0, 1, 2].map(j => n0[j] * .35 + look[j]));
  F.add(numbered([x, y, z], r, N, n), ballSkin(n));
  const X = unit(cross([0, 1, 0], N)), Y = cross(N, X);
  F.add(roll(ring(12).map(a => [
    ...[0, 1, 2].map(j => [x, y, z][j] + X[j] * cos(-a * RAD) * r + Y[j] * sin(-a * RAD) * r + N[j] * .012), r * .15, r * .22
  ]), { out: () => N, closed: true, n: 4, round: 12 }), metal);
}

// ---------------------------------------------------------------- the cue, and the hand that holds it
/** A cue from a (its foot) to b (its tip); `butt` is the length of its dark end. With `light` its shaft is a tube that glows in that colour. */
export function cue(F: { add: Add }, { a = [-.62, -.95, -.5], b = [.69, 1.03, -.5], light, r = light ? .027 : .025, butt = light ? .95 : .9 }: Cue = {}) {
  if (light) tube(F, light, a, b, r, butt); else maple(F.add, a, b, r, butt);
}
function tube(F: { add: Add }, c: string, a: Point, b: Point, r: number, butt: number) {
  const C = lin(c), dark = lin('#20244a'), tip = lin('#5a8fc0'), pale = lin('#cfc9dc'), L = hypot(...[0, 1, 2].map(j => b[j] - a[j]));
  const D = [0, 1, 2].map(j => (b[j] - a[j]) / L), G = brass.c;
  F.add(roll([...Array(9)].map((_, i) => [...[0, 1, 2].map(j => mix(a[j], b[j], i / 8)), mix(r * 1.3, r * .88, i / 8)]), { n: 2, round: 18, blunt: .5 }), {
    prop: true, gloss: .3, power: 30, deep: .5, paint: (s, col) => {
      const t = (s.x - a[0]) * D[0] + (s.y - a[1]) * D[1] + (s.z - a[2]) * D[2], e = L - t;
      const k = e < .03 ? tip : e < .085 ? pale : t < butt ? dark : C;
      const ring = t < butt && t > butt - .03 || e >= .085 && e < .1 || t < butt - .12 && t > butt - .135;
      for (let j = 0; j < 3; j++) col[j] = ring ? G[j] : k[j];
      if (!ring && t > butt && e > .1) {
        const v = max(0, s.nz);
        for (let j = 0; j < 3; j++) col[j] *= .45;
        s.gloss = .1;
        s.tint = C;
        s.glow = .3 + .42 * v * v * v;
      }
    }
  });
}
/** Whatever is made for the viewer's left, made for the right. */
const mirrored = (add: Add): Add => (m, mat) => {
  const flip = (A: Float32Array) => { const B = A.slice(); for (let i = 0; i < B.length; i += 3) B[i] *= -1; return B; }, T = m.t.slice();
  for (let i = 0; i < T.length; i += 3) { T[i] = m.t[i + 1]; T[i + 1] = m.t[i]; }
  const { paint: f, hole: h } = mat;
  return add({ ...m, p: flip(m.p), n: flip(m.n), t: T }, {
    ...mat, hole: h && ((x, y, z) => h(-x, y, z)), paint: f && ((s, col) => {
      s.x = -s.x;
      f(s, col);
      s.x = -s.x;
    })
  });
};
/** A fist closed round a cue that stands before the chest: on the viewer's left, or on the right with `side` 1. `at` is
    always given for the left. `glove` a colour, `leather` how it shines, `blush` its shade; `cuff`: a plain cuff, so much
    paler than the sleeve; `light` as for the cue. */
export function grip(F: Wearer, {
  at = [-.55, -.24, .36], side = -1, size = 1, sleeve, low, cuff, glove, leather, blush = 1.25, lean = .055, top = 1.03, light
}: Grip) {
  const put = (m: Mesh, mat: Material) => F.add(m, { ...mat, prop: true });
  const add = side > 0 ? mirrored(put) : put, S = glove ? { ...F.S, skin: glove, blush: shade(glove, blush) } : F.S;
  const arm = cloth(sleeve, { low }); let n = 0;
  fist((m, mat) => {
    const i = n++; // the hand, a nail, the cuff, the arm
    if (glove && i === 1) return;
    add(m, i === 0 && glove ? { ...mat, ...leather, skin: 0 } : i === 2 && cuff ? { ...arm, c: arm.c.map(v => v * cuff), paint: null } : mat);
  }, S, at, arm, size);
  const q = light && side > 0 ? -1 : 1;
  cue(light ? F : { ...F, add }, {
    a: [q * (at[0] - .06), -1.15, at[2] + .05], b: [q * (at[0] + lean), top, at[2] - .1], r: light ? .027 : .026, butt: light ? .74 : .72, light
  });
}

// ================================================================
// Tops. `c` is always the colour of the thing itself.
// Coats and jackets. Heights are given from the shoulders (F.y), widths
// from the neckline (N) and the shoulders (w), so one cut fits every body.

/** What tops share: how thick, how full, where the neck begins; `marks` and the rest are for `marked`. */
type Top = Omit<ClothLook, 'seam'> & { t?: number; loose?: number; neck?: Point[]; seam?: boolean; marks?: Mark[]; hole?: Hole; rib?: Rib };
/** The person in a top: its field `f`, the height of its front `z`, and the places `on` the edge of its neck. */
interface Garment extends Omit<Wearer, 'on'> { f: Field; L: Weight; edge: Weight; z: Relief; on(a: number, off?: number): Point }
type Weight = (a: number) => number;
type Band = ClothLook & { h?: number; d?: number; ribs?: boolean; up?: number; tucked?: boolean };
type Knit = Omit<Top, 'c'> & { c?: string; shirt?: string | null };
/** What is seen under a coat: a colour, or what else is worn there. */
export type Under = string | { tee?: string; roll?: string; shirt?: string; tie?: Parameters<typeof tie>[1]; bow?: Bow };
export interface Coat { c?: string; lapel?: string; under?: Under; button?: Material; weave?: Tweed }
interface Revers { brk: number; wide?: number; peak?: number; thick?: number; tip?: number; start?: Point[] }

// ---------------------------------------------------------------- cuts
/** The body and sleeves of a soft top. `neck` is how far its opening keeps from the neck, by the angle from the front; `loose` how full it is. */
export function top(F: Wearer, c: string, {
  t = .022, loose = 1, neck = [[0, .036], [60, .032], [100, .026], [180, .012]], seam = true, marks = [], hole, ...o
}: Top = {}): Garment {
  const { S, w, y, n, skin } = F;
  const b = bust(S.open ? { ...S, body: { ...S.body, creased: min(S.body.creased ?? 1, t * 36) } } : S, F.add);
  const L = curve(neck);
  const edge = curve([0, 15, 30, 45, 60, 75, 90, 110, 130, 150, 180].map(a => [a, F.at(a, L(a), t)[1]]));
  // full sleeves that hang from the shoulder and swell a little before the elbow
  const W = detail.whole, sleeves = sym(limb([
    [w - .02, y - .1, -.09, .165], [w + .06, y - .3, -.07, .168 + .012 * loose], [w + .1, y - .55, -.04, .17 + .022 * loose],
    [w + .1, y - .85, -.02, .165 + .02 * loose]
  ]));
  const full = su(.1, (x, h, z) => skin(x, h, z) - t, W ? (x, h, z) => max(sleeves(x, h, z), W.cuff - h) : sleeves);
  const f = b.worn(full);
  const sewn = seam ? [{ q: (x: number, h: number, z: number) => z < -.3 ? 1 : abs(F.sleeve(x, h)), r: .017, h: -.0075, flat: 2 }] : [];
  const mat = marked(F, c, [...sewn, ...marks], o);
  const shut = (x: number, h: number, z: number) => {
    const r = hypot(x, z - CZ);
    return r < n + .17 && h > edge(atan2(abs(x), z - CZ) / RAD) || hole?.(x, h, z);
  };
  b.layer(t, { ...mat, hole: shut }, f, min(y + .4, F.side + .12));
  F.t = F.inner = t; return { ...F, t, f, L, edge, z: front(f), on: (a, off = 0) => F.at(a, L(a), t + off) };
}
/** The neck of a top under a shirt collar: it keeps down at the sides, so that the collar lies over it. */
const under = [[0, .036], [40, .048], [90, .05], [180, .02]], necked = <O extends Top>(c: string | null, o: O): O => c ? { neck: under, ...o } : o;
/** A band round the neck of a top. */
export function neckband(F: Wearer, T: { skin: Field; on: Garment['on'] }, c: string, { h = .027, d = .017, ribs = true, up = .012, tucked, ...o }: Band = {}) {
  const out = (p: Point) => { const n = slopeAt(T.skin, p, .03), r = unit([p[0], 0, p[2] - CZ]); return unit([0, 1, 2].map(j => n[j] * .5 + r[j])); };
  F.add(roll(ring(18).map(a => {
    const p = T.on(a > 180 ? 360 - a : a);
    return [a > 180 ? -p[0] : p[0], p[1] + up, p[2], h, d];
  }), { out, closed: true, n: 4, round: 16, square: 2.6 }), {
    ...marked(F, c, [], { rib: ribs && upright(F), ...o }), hole: tucked ? (x, h, z) => z < CZ + abs(x) : null
  });
}
/** The collar of a shirt that lies over the neck of whatever is worn on it, with a stand inside. `wide` spreads it, `long` its points. */
export function collar(F: Wearer, c = '#f1ebe4', { t = .03, wide = 1, long = 1, a = 29, stand = true, low = .8 }: {
  t?: number; wide?: number; long?: number; a?: number; stand?: boolean; low?: number
} = {}) {
  const white = cloth(c, { deep: .4, low }), over = (x: number, y: number, z: number): number => F.skin(x, y, z) - t;
  const fold = (q: number) => F.side - .035 - .05 * cos(q * RAD);
  const row = (q: number, g: number, q1 = q): Point[] => [F.beside(q, fold(q), .016), F.at(q1, g, t)];
  F.add(leaf(over, [
    row(4, .04), row(9, .066 * long, 12 * wide), row(17, .096 * long, 21 * wide), row(23, .122 * long, a * wide), row(29, .112 * long, a * wide + 7),
    row(40, .092, 45), row(64, .078), row(98, .085), row(140, .05), row(180, .035)
  ], .019, { n: 5, blunt: 3 }), white);
  if (stand) F.add(roll(ring(16).map(q => {
    const p = F.beside(q > 180 ? 360 - q : q, fold(q) - .034, .009);
    return [q > 180 ? -p[0] : p[0], p[1], p[2], .048, .008];
  }), { out: p => unit([p[0], 0, p[2] - CZ]), closed: true, n: 4, round: 12, square: 3 }), white);
}

// ---------------------------------------------------------------- tops
const level = (y0: number, k = 0): Relief => (x, y) => abs(y - y0 - k * abs(x)) / sqrt(1 + k * k);
const onArm = (F: Wearer, q: Relief, only = 0): Field => (x, y, z) => F.sleeve(x, y) < .012 || only * x < 0 ? 9 : q(x, y);
/** marcus.sunday: a soft sweatshirt over a shirt. */
export function crew(F: Wearer, { c: body = '#8fb9dc', shirt = '#f1ebe4', ...o }: Knit = {}) {
  const T = top(F, body, { loose: 1.3, ...necked(shirt, o) });
  neckband(F, T, body, { tucked: !!shirt });
  if (shirt) collar(F, shirt, { t: .05 });
  return T;
}
/** jo.knit: a dark jumper, stripes on one sleeve or on both. */
export function striped(F: Wearer, {
  c: body = '#4c2058', stripes = ['#b9a0c8', '#f0a45c', '#f4e4dc'], shirt = '#f1ebe4', at = .1, both = false, ...o
}: Knit & { stripes?: string[]; at?: number; both?: boolean } = {}) {
  const T = top(F, body, {
    ...necked(shirt, o), marks: stripes.map((k, i) => ({ q: onArm(F, level(F.y - at - i * .044, .12), both ? 0 : 1), r: .0155, h: .005, c: k }))
  });
  neckband(F, T, body, { tucked: !!shirt }); if (shirt) collar(F, shirt, { t: .048 }); return T;
}
/** What shows of a white tee in the neck of another top. */
function innerTee(F: Wearer, body: string) {
  const { n, y } = F, L = curve([[0, .03], [90, .022], [180, .01]]);
  const T = { ...F, on: (a: number, off = 0) => F.at(a, L(a), .017 + off) };
  const white = cloth(body, { deep: .45, low: .85 }), line = curve([0, 30, 60, 90, 130, 180].map(a => [a, T.on(a)[1]]));
  const g = (x: number, h: number, z: number) => F.skin(x, h, z) - .017;
  F.add(nets(g, [-n - .13, y - .2, -.3, n + .13, F.side + .04, .36], .0135), {
    ...white, hole: (x, h, z) => hypot(x, z - CZ) > n + .12 || h > line(atan2(abs(x), z - CZ) / RAD)
  });
  neckband(F, T, body, { h: .021, d: .012, ribs: false, deep: .45, low: .85 });
}
/** Whole sleeves made short: they end a little below `cut`, where the cuffs go. */
export const shorten = (cut: number) => { if (detail.whole) { detail.whole.cuff = cut - .03; near.id++; } };
/** The ends of two short or rolled sleeves, and the bare arms below them. */
export function cuffs(F: Wearer, T: Garment, c: string, cut: number, { h = .034, d = .02, turns = 1 }: { h?: number; d?: number; turns?: number } = {}) {
  const { w, arm } = T, tone = lin(T.S.skin), pink = lin(T.S.blush);
  for (const q of [-1, 1]) {
    for (let k = 0; k < turns; k++) F.add(roll(ring(14).map(a => {
      const x0 = sin(a * RAD), z0 = cos(a * RAD), y0 = cut + k * h * 1.15;
      let R = .1, X = 0, Y = 0, Z = 0;
      for (let i = 0; i < 24; i++) {
        const [cx, cz] = arm(y0);
        X = cx + x0 * R;
        Y = y0 + .25 * (X - w);
        Z = cz + z0 * R;
        R -= T.f(X, Y, Z) * .8;
        if (R > .3) R = .3;
      }
      return [q * X, Y, Z, h, d];
    }), {
      out: p => {
        const [cx, cz] = arm(p[1]);
        return unit([p[0] - q * cx, 0, p[2] - cz]);
      }, closed: true, n: 4, round: 14, square: 3
    }), { ...cloth(c, { low: .8, deep: .5 }), hole: (x, h) => T.sleeve(x, h) < .012 });
    const bare = detail.whole ? armBones(T.S).map(([x, h, z, r]) => [q * x, h, z, r * .8]) : [
      [q * (w + .02), T.y - .12, -.09, .12], [q * (w + .085), T.y - .5, -.05, .118], [q * (w + .1), T.y - .95, -.02, .1]
    ];
    F.add(nets(limb(bare), [q * w - (q > 0 ? .1 : .3), detail.whole ? T.y - WRIST - .1 : T.y - .56, -.3, q * w + (q > 0 ? .3 : .1), cut + .02, .2], .017), {
      skin: 1, gloss: .07, power: 9, deep: .8, rim: .55, paint: (s, col) => {
        for (let j = 0; j < 3; j++) col[j] = mix(tone[j], pink[j], .16);
      }
    });
  }
}
/** wes, jo, priya: a hoodie; the hood lies round the neck as one thick soft roll, a tee shows in its V, two cords hang from it. */
export function hoodie(F: Wearer, {
  c: body = '#ec9a4c', lining = '#cf4326', shirt = '#f3ece6', cord = '#7a2a1c', high = 1, cords = 1, ...o
}: Knit & { lining?: string; cord?: string; high?: number; cords?: number } = {}) {
  const { n: N, k } = F, t = .024;
  const T = top(F, body, {
    t, loose: 1.1, neck: F.covered ? [[0, .01], [180, .01]] : [[0, .085 * k], [30, .07 * k], [60, .05 * k], [100, .035], [180, .015]], ...o
  });
  if (F.covered) return T;
  const P = (a: number, R: number, h: number): Point => [sin(a * RAD) * R, h, CZ + cos(a * RAD) * R];
  const lie = (a: number, R: number, h: number) => settle(T.f, P(a, R, h));
  const G = (a: number, g: number, o: number) => F.at(a, g * k, o);
  const crest = (a: number, g: number, h: number) => P(a, N + g * k, F.side + h * high), v = G(3, .1, t);
  const rows = [
    [[.003, v[1] + .012, v[2]], [.008, v[1] - .004, v[2] + .03], [.014, v[1] - .022, v[2]]], [G(10, .088, t), lift(G(10, .104, t), .036), G(10, .118, t)],
    [G(22, .082, t), lift(G(22, .108, t), .052), G(22, .13, t)], [G(38, .074, 0), lift(G(40, .118, t), .064), G(39, .156, t)],
    [G(60, .06, 0), crest(60, .13, .012), G(62, .222, t)], [G(88, .048, 0), crest(88, .16, .04), lie(88, N + .29 * k, F.side - .12)],
    [F.at(118, .04, 0), crest(120, .17, .055), lie(118, N + .28 * k, F.side - .15)],
    [F.at(150, .02, 0), crest(150, .175, .055), lie(150, N + .26, F.side - .22)], [F.at(180, .012, 0), crest(180, .175, .055), lie(180, N + .25, F.side - .26)]
  ];
  const shell = cloth(body), L = lin(lining ?? body).map(v => v * 1.3);
  F.add(leaf(T.f, rows, .052, { n: 6, m: 34, off: -.012, blunt: 9 }), {
    ...shell, paint: (s, col) => {
      shell.paint(s, col);
      const q = step(.46, .4, .5 - .5 * cos(s.u * 2 * PI)), f = col[0] / shell.c[0];
      for (let j = 0; j < 3; j++) col[j] = mix(col[j], L[j] * f, q);
      const lift = 1 + .6 * q * (1.2 - s.ao);
      for (let j = 0; j < 3; j++) col[j] *= lift;
    }
  });
  if (shirt) innerTee(F, shirt); if (cords) strings(F, T, cord, cords); return T;
}
const lift = (p: Point, h: number): Point => [p[0] * 1.02, p[1] + h, p[2] + h * .5];
/** Two cords that hang from under a hood, a knot at the end of each. */
function strings(F: Wearer, T: Garment, c = '#7a2a1c', long = 1) {
  const cord = cloth(c, { gloss: .12, power: 12, low: .85 }), y0 = T.at(18, .115 * T.k, 0)[1];
  for (const q of [-1, 1]) {
    const x = .078 + .02 * (T.w - .5);
    const pts = [
      [x - .006, y0 + .02], [x + .004, y0 - .05], [x + (q > 0 ? .012 : -.004), y0 - .13 * long], [x + (q > 0 ? .004 : .01), y0 - (q > 0 ? .25 : .22) * long]
    ];
    const K = smooth(pts, 5).map(([a, b]) => [q * a, b, T.z(q * a, b) + .007, .0085, .0085]), e = K[K.length - 1];
    F.add(roll(K, { n: 1, round: 10 }), cord);
    F.add(orb([e[0], e[1], e[2] + .003], [.0135, .016, .0125], 16, 10), cord);
    F.add(roll([[e[0], e[1] - .01, e[2], .008, .008], [e[0] + q * .002, e[1] - .034, e[2], .0125, .01]], { n: 3, round: 10 }), cord);
  }
}
/** dana: a blouse with a big flat collar, open at the neck, buttoned under one long placket. Its sleeves are rolled over the elbow. */
export function blouse(F: Wearer, { c: body = '#e87a22', trim = null, button = '#f6d9a4', deep = .16, rolled = .5, buttons = true, ...o }: Omit<Top, 'c'> & {
  c?: string; trim?: string | null; button?: string; rolled?: number; buttons?: boolean
} = {}) {
  const { y, w, at } = F, t = .018, face = trim ?? body, cloak = (x: number, h: number, z: number) => F.skin(x, h, z) - t;
  // the fold runs from the bottom of the opening up beside the neck and round behind it
  const z0 = front(cloak), vy = at(0, .036)[1] - deep * .5, on = (x: number, h: number) => [x, h, z0(x, h)];
  const fold = (q: number) => F.side - .02 - .05 * cos(q * RAD), wide = .13 + .09 * w, Q = at(62, .035, t);
  const way = (u: number) => on(Q[0] * u ** .9, mix(vy, Q[1], u ** 1.15)), near = (q: number) => F.beside(q, fold(q), .02);
  const V = curve([0, .15, .35, .6, .8, 1].map(way).map(p => [p[0] + .006, p[1] - .006])), cut = y - rolled, slit = abs(Q[0]); shorten(cut);
  const T = top(F, body, {
    t, loose: .5, neck: [[0, 0], [38, 0], [48, .05], [90, .055], [180, .035]], ...o,
    hole: (x, h, z) => z > CZ && abs(x) < slit && h > V(abs(x)) || F.sleeve(x, h) > -.03 && h < cut + .25 * (abs(x) - w) && !(detail.whole && h < cut - .12),
    marks: [-1, 1].map(q => ({ q: (x, h, z) => z < 0 || h > vy + .03 ? 9 : abs(x - q * .034), r: .006, h: -.004, flat: 2 }))
  });
  const tip = on(wide * 1.05, vy - .02), along = (u: number) => settle(cloak, lerp(tip, at(80, .118, t), u));
  const rows = [
    [way(0), on(.012, vy - .012)], [way(.16), on(wide * .38, vy - .026)], [way(.32), on(wide * .75, vy - .044)], [way(.46), on(wide, vy - .055)],
    [way(.6), tip], [way(.8), along(.42)], [near(68), along(.78)], [near(95), at(95, .115, t)], [near(135), at(135, .06, t)], [near(180), at(180, .04, t)]
  ];
  F.add(leaf((x, h, z) => cloak(x, h, z) - .003, rows, .022, { n: 6, blunt: 3 }), cloth(face, { gloss: .05, power: 8 })); if (!F.S.open) innerTee(F, '#f3ece6');
  if (buttons) for (let i = 0; i < 3; i++) {
    const h = vy - .06 - i * .105;
    F.add(orb([0, h, T.z(0, h) + .005], [.0145, .0145, .008], 16, 10), cloth(button, { gloss: .4, power: 40 }));
  }
  cuffs(F, T, face, cut, { h: .036, turns: 2, d: .022 }); return T;
}
/** Only the neck of it, to wear under a waistcoat or a jacket. */
export function turtle(F: Wearer, c: string, { high = 1, folds = 2, t = .022 }: { high?: number; folds?: number; t?: number } = {}) {
  const mat = marked(F, c, [], { rib: upright(F, .024, .7), low: .8 }), tilt = (a: number, k: number) => k * cos(a * RAD);
  for (let i = 0; i < folds; i++) {
    const last = i === folds - 1, h = (F.side - .05 + .08 * i * high), fat = last ? .044 : .05;
    F.add(roll(ring(18).map(a => {
      const q = a > 180 ? 360 - a : a, p = F.beside(q, h - tilt(a, .055 - .022 * i), t + .016 - .012 * i);
      return [a > 180 ? -p[0] : p[0], p[1], p[2], .056 * high, fat * .85];
    }), { out: p => unit([p[0], last ? .05 : .22, p[2] - CZ]), closed: true, n: 4, round: 22, square: 2.5 }), mat);
  }
}
/** A plain dress shirt, buttoned up. */
export function shirt(F: Wearer, {
  c: body = '#f3ece2', button = '#e9ddca', buttons = true, ...o
}: Omit<Top, 'c'> & { c?: string; button?: string; buttons?: boolean } = {}) {
  const T = top(F, body, {
    t: .02, loose: .2, deep: .4, low: .8, neck: [[0, .014], [22, .034], ...under.slice(1)], ...o,
    marks: [-1, 1].map(q => ({ q: (x, h, z) => z < 0 ? 9 : abs(x - q * .036), r: .005, h: -.003, flat: 2 }))
  });
  collar(F, body, { t: .028 });
  if (buttons)
    for (let h = T.at(0, .1)[1] - .03; h > -.9; h -= .11)
      F.add(orb([0, h, T.z(0, h) + .005], [.015, .015, .008], 16, 10), cloth(button, { gloss: .4, power: 40 }));
  return T;
}

// ---------------------------------------------------------------- what is worn under it
const crewneck = (z: number) => .175 - .36 * (z + .1);
/** A plain tee with a neckband; only as wide as the coat over it is open. */
function tee(F: Wearer, c: string, { t = .006, reach = F.N + .16, low = 0 }: { t?: number; reach?: number; low?: number } = {}) {
  const f = F.off(t), high = (z: number) => crewneck(z) - low, behind = (x: number, y: number, z: number) => z < -.03;
  const m = { ...stuff(c, { deep: .45, low: .82 }), hole: behind }, { y } = F;
  F.layer((x, yy, z) => {
    const d = f(x, yy, z), c2 = min(yy - y - high(z), d + t + .03), k = .02 - abs(d - c2);
    return max(d, c2) + (k > 0 ? k * k / .08 : 0);
  }, reach, m);
  F.loop(F.off(t), z => high(z) - .004, .019, .012, { ...stuff(shade(c, 1.12), { deep: .45, low: .9, over: ribbed(64, .14) }), hole: behind });
  return f;
}
/** A jumper with a rolled neck. */
const rolled = (F: Wearer, c: string, { reach, t = .01 }: { reach: number; t?: number }) => {
  F.layer(F.off(t), reach, stuff(c, { deep: .5, low: .82 }), .2);
  turtle(F, shade(c, 1.08), { t });
};
/** A shirt with its collar shut. */
export const shirted = (F: Wearer, c: string, { reach, t = .008 }: { reach: number; t?: number }) => {
  F.layer(F.off(t), reach, stuff(c, { deep: .4, low: .82 }), .19);
  collar(F, c, { t: t + .006, low: .82 });
};
/** What is seen under an open coat: a colour, for what the shop sells with it, or { tee | roll | shirt: colour, tie | bow: options }. */
export const beneath = (F: Wearer, u: Under, kind: 'tee' | 'shirt' | 'roll', o: { reach: number; t?: number; low?: number }) => {
  const a = typeof u === 'string' ? { [kind]: u } : u;
  F.inner = .008;
  if (a.tee) tee(F, a.tee, o);
  if (a.roll) rolled(F, a.roll, o);
  if (a.shirt) shirted(F, a.shirt, o);
  if (a.tie) tie(F, a.tie);
  if (a.bow) bow(F, a.bow);
};

// ---------------------------------------------------------------- collars
/** The part of a collar that goes round the neck: rows [way round, fold, lower edge, how far out, way round of the lower edge]; `r` the ring of the fold. */
export const neckRows = (F: Wearer, r: number, thick: number, rows: Point[]): Edge[] => rows.map(([a, i, o, k, b = a]) => [
  F.ring(a, F.n + r, i), F.ring(b, F.n + r + k, o), thick, -1
]);
/** Collar and lapel with a step between them: `wide` how far the lapel reaches out, `peak` how far its point goes up, `brk` where the fronts meet. */
export function revers(F: Wearer, t: number, mat: Material, { brk, wide = .4, peak = 0, thick = .034, tip = -.03, start = [[-.08, .0], [0, .01]] }: Revers) {
  const { N, w } = F, f = F.off(t), P = F.on(f), H = (u: number) => mix(brk, .16, u);
  const g = curve([...start.map(([d, x]) => [brk + d, x]), [.16, N]]), X = (d: number, u: number) => g(d) - .012 + u * w * wide;
  const row = (u: number, k: number, up = 0, dn = 0, e = 0): Edge => [P(X(H(u), e), H(u) + dn), P(X(H(u), e + k), H(u) + up), thick, 1];
  F.lay3(f, [
    row(tip, .03, .0), row(tip + .1, .16, -.01), row(.3, .5, -.02), row(.58, .88, -.02), row(.8, 1.02, peak * .8 - .01),
    row(.885, .72 + peak * 2, peak * .5 - .015, .0), row(1.02, .2, .0)
  ], mat, { whole: false, across: 26, arch: .014 });
  const top = (x: number, yy: number, z: number) => f(x, yy, z) - .008 - (thick + .006) * step(-.16, .03, z);
  F.lay3(top, neckRows(F, .06, thick, [
    [41, .165, .055, .135, 47], [50, .21, .04, .17, 55], [63, .255, .055, .18, 65], [82, .3, .09, .165], [115, .335, .125, .14], [180, .35, .14, .125]
  ]), mat, { across: 24, lift: .004, calm: 6 });
}
/** One soft roll from the nape down both fronts: rows of the front as [inner x, dy, outer x, dy]; `r` the ring at the neck. */
function shawl(F: Wearer, t: number, mat: Material, rows: Point[], {
  thick = .04, inn = [[60, .15], [84, .23], [115, .29], [180, .32]], out = [.04, .08, .12, .14], wide = .12, r = F.n + .07, crest = 0, ...o
}: Lay3 & { thick?: number; inn?: Point[]; out?: Point; wide?: number; r?: number; crest?: number } = {}) {
  const P = F.on(F.off(t));
  F.lay3(F.off(t), [
    ...rows.map(([a, i, c, q, th, up = 0]): Edge => [P(a, i), P(c, q), th ?? thick, 1, [0, up * .5, up]]),
    ...inn.map(([a, i], j): Edge => [
      F.ring(a, r - .012 * j, i), F.ring(a, r + wide, out[j]), thick, -1, [sin(a * RAD) * crest * .3, crest, cos(a * RAD) * crest * .3]
    ])
  ], mat, o);
}

// ---------------------------------------------------------------- the rail
/** Last Set: a double-breasted long coat with peaked lapels, brass buttons, a shirt and a tie. */
function lounge(F: Wearer, { c = '#5f2069', lapel = shade(c, 1.1), under = { shirt: '#f3ece2', tie: { c: '#a81e2c' } }, button = brass, weave }: Coat = {}) {
  const { w, N } = F, brk = -.24, t = .05, m = stuff(c, { seam: w - .07, over: tweed(weave) }); beneath(F, under, 'shirt', { reach: N + .1 });
  const lap = (x: number, y: number, z: number) => z > 0 ? .012 * step(.012, -.012, x - .3 * w) * step(brk + .03, brk - .03, y - F.y) : 0;
  F.shell({ t, gap: [[-.6, -.05], [brk - .05, -.03], [brk, .0], [.16, N], [.3, N]], relief: lap }, m);
  revers(F, t, stuff(lapel, { low: .8, over: tweed(weave) }), { brk, wide: .42, peak: .05 });
  for (const q of [-1, 1]) for (const [dy, x] of [[-.265, .235], [-.4, .225], [-.535, .22]]) F.stud(F.off(t + .004), q * x * w, dy, .026, button);
}
/** Overdue: an overcoat worn open over a roll-neck. */
function overdue(F: Wearer, {
  c = '#b48067', lapel = shade(c, 1.08), under = '#efe6cf', button = '#6b3a26', weave
}: Omit<Coat, 'button'> & { button?: string } = {}) {
  const { w, N } = F, t = .056, g = .3 * w; beneath(F, under, 'roll', { reach: N + .1 });
  F.shell({ t, gap: [[-.6, g * .85], [-.36, g * .82], [-.06, g * 1.02], [.16, N], [.3, N]] }, stuff(c, { seam: w - .07, over: tweed(weave) }));
  revers(F, t, stuff(lapel, { low: .8, over: tweed(weave) }), {
    brk: -.36, start: [[-.24, g * .85], [0, g * .82], [.3, g * 1.02]], wide: .36, thick: .04, tip: -.16
  });
  for (const dy of [-.33, -.5]) F.stud(F.off(t + .002), g + .07, dy, .034, stuff(button, { gloss: .4, power: 30 }));
}
/** Front Row: a blazer with one button over a pale roll-neck, its lapels notched or in one soft shawl. */
function frontrow(F: Wearer, {
  c = '#672a78', lapel = shade(c, 1.1), under = '#efe6cf', button = brass, cut = 'notch', weave
}: Coat & { cut?: 'notch' | 'peak' | 'shawl' } = {}) {
  const { w, N } = F, t = .05, brk = -.46;
  const gap = [[-.62, .06], [brk - .04, .0], [brk + .04, .02], [-.1, N * .8], [.16, N * 1.02], [.3, N]];
  const m = stuff(lapel, { low: .8, over: tweed(weave) }); beneath(F, under, 'roll', { reach: N + .1 });
  // the shoulders are built out a little
  F.shell({
    t, gap, relief: (x, y, z) => .02 * step(F.w - .16, F.w - .02, abs(x)) * step(F.y - .2, F.y - .06, y)
  }, stuff(c, { seam: w - .05, over: tweed(weave) }));
  if (cut === 'shawl') {
    const g = curve(gap);
    shawl(F, t, m, [[brk - .02, .03], [-.3, .14], [-.14, .2], [.0, .19]].map(([d, k]) => [g(d) - .01, d, g(d) + k * (.4 + w), d]), { thick: .036, wide: .15 });
  }
  else revers(F, t, m, { brk, start: [[-.05, 0], [.04, .02], [.36, N * .8]], wide: .42 });
  F.stud(F.off(t + .004), .035, brk - .055, .036, typeof button === 'string' ? stuff(button, { gloss: .5, power: 30 }) : button);
}
/** Long Haul: a sheepskin with its fleece turned out down both fronts. */
function sheepskin(F: Wearer, { c = '#7c241c', pile = '#f0e2bf', under = '#efe9dc' }: { c?: string; pile?: string; under?: Under } = {}) {
  const { w, N } = F, t = .062, g = .24 * w;
  beneath(F, under, 'tee', { reach: N + .1 });
  F.shell({ t, gap: [[-.6, g * .8], [-.2, g * .8], [.0, g], [.16, N], [.3, N]], soft: .04 }, stuff(c, { seam: w - .07 }));
  shawl(F, t, fleece(pile), [
    [g * .68, -.64, g * .8 + .13, -.64], [g * .7, -.42, g * .8 + .14, -.42], [g * .7, -.24, g * .8 + .18, -.24], [g * .76, -.12, g + .24, -.1],
    [g * .92, -.02, g + .21, .0]
  ], {
    thick: .105, inn: [[52, .13], [74, .22], [105, .3], [180, .35]], out: [.07, .09, .11, .13], wide: .17, crest: .03, r: F.n + .085, lump: .018, plump: true,
    per: 11
  });
}
/** A hood that hangs down behind: thick, open in front, its lining seen inside. */
function hood(F: Wearer, t: number, mat: Cloth, lining: string, g: (dy: number) => number, { thick = .05, big = 1 }: { thick?: number; big?: number } = {}) {
  if (F.covered) return;
  const C = lin(lining);
  const m = {
    ...mat, paint: (s: Sample, col: Point) => {
      mat.paint(s, col);
      const u = s.u * 2, k = u < 1 ? step(.4, .385, u) : 1;
      for (let j = 0; j < 3; j++) col[j] = mix(col[j], C[j], k);
      if (u < 1) dim(col, 1 - .3 * exp(-(((u - .43) / .012) ** 2)));
    }
  };
  shawl(F, t, m, [
    [g(-.32) - .004, -.32, g(-.32) + .012, -.32, .008], [g(-.21) - .01, -.2, g(-.21) + .036, -.2, .026],
    [g(-.1) - .01, -.1, g(-.1) + .07 * big, -.1, .035, .008], [g(.0) - .01, .0, g(.0) + .125 * big, -.01, .05, .02]
  ], {
    thick, inn: [[50, .1], [74, .17], [110, .22], [180, .25]], out: [.04, .06, .08, .1], wide: .22 * big, crest: .11 * big, r: F.n + .055, across: 34, per: 11
  });
}
/** Night Shift: a hooded jacket, open, lined, with snaps. */
function nightshift(F: Wearer, {
  c = '#5f7430', lining = '#eadfb8', under = '#efe6cf', button = brass, edge = lining, snaps = [-.16, -.33, -.5]
}: Coat & { lining?: string; edge?: string; snaps?: Point } = {}) {
  const { w, N } = F, t = .058, k = .26 * w, gap = [[-.6, k], [-.2, k * .98], [.0, k * 1.02], [.16, N], [.3, N]], g = curve(gap);
  const m = stuff(c, { seam: w - .07 }); beneath(F, under, 'tee', { reach: N + .1 }); F.shell({ t, gap }, m);
  const line = stuff(edge, { low: .8 }), f = F.off(t - .012);
  for (const q of [-1, 1]) F.strip(f, [-.62, -.4, -.2, -.05, .08].map(d => [q * (g(d) + .004), d]), .013, .02, line);
  hood(F, t, m, lining, g); for (const dy of snaps) F.stud(F.off(t + .002), k + .06, dy, .022, button);
  for (const q of [-1, 1]) { F.strip(F.off(t), [[q * (k + .115), -.62], [q * (k + .115), -.3], [q * (k + .118), -.08]], .004, .006, stuff(shade(c, .8))); }
}
/** Two breast pockets with flaps, each with its button. */
function flaps(F: Wearer, t: number, x: number, dy: number, ww: number, hh: number, mat: Material, button: Material) {
  for (const q of [-1, 1]) {
    const L = [q > 0 ? x : -x - ww, q > 0 ? x + ww : -x], c = (L[0] + L[1]) / 2;
    F.patch(t, [[L[0] + .008, dy - .02], [L[0] + .008, dy - hh]], [[L[1] - .008, dy - .02], [L[1] - .008, dy - hh]], .02, mat);
    F.patch(t + .012, [[L[0], dy], [L[0], dy - .055], [L[0] + .012, dy - .07]], [[L[1], dy], [L[1], dy - .055], [L[1] - .012, dy - .07]], .024, mat);
    if (button) F.stud(F.off(t + .034), c, dy - .045, .015, button);
  }
}
/** Home Team: a letter jacket: pale sleeves, a rib collar with stripes, snaps, and a star on the chest (`patch` its ground; `star: false`: none). */
function varsity(F: Wearer, {
  c = '#d3901c', sleeves = '#efe5cd', rib = '#efe5cd', stripe = '#6a4a72', under = '#ece7e4', star: starred = true, patch = '#33405e'
}: { c?: string; sleeves?: string; rib?: string; stripe?: string; under?: Under; star?: boolean; patch?: string } = {}) {
  const { w, N, armhole } = F, t = .052, g = .2 * w, A = lin(sleeves);
  const body = stuff(c, {
    over: (s, col) => {
      const d = armhole(s.x, s.y), l = mix(.72, 1, step(-.85, -.3, s.y));
      tint(col, A.map(v => v * l), step(-.004, .004, d));
      dim(col, 1 - .35 * exp(-((d / .008) ** 2)));
    }
  });
  beneath(F, under, 'tee', { reach: N + .1 });
  F.shell({
    t, gap: [[-.6, g], [-.1, g], [.06, g * 1.08], [.16, N], [.3, N]], relief: (x, y) => {
      const d = armhole(x, y);
      return -.012 * exp(-((d / .02) ** 2)) + .01 * step(0, .03, d);
    }
  }, body);
  const S2 = lin(stripe);
  const ribs = ribbed(70, .16);
  const R = stuff(rib, {
    deep: .5, low: .9, over: (s, col, own) => {
      const u = s.u < .5 ? s.u * 2 : 2 - s.u * 2;
      tint(col, S2, max(step(.16, .2, u) * step(.4, .36, u), step(.58, .62, u) * step(.82, .78, u)));
      ribs(s, col, own);
    }
  });
  F.lay3(F.off(t), [
    [P0(F, t, g * .92, -.08), P0(F, t, g + .05, -.085), .03, 1], [P0(F, t, g * .98, .0), P0(F, t, g + .1, -.02), .034, 1],
    ...neckRows(F, .07, .034, [[52, .13, .04, .11], [76, .2, .09, .1], [110, .26, .13, .09], [180, .29, .15, .09]])
  ], R, { across: 28 });
  for (const q of [-1, 1]) F.strip(F.off(t), [[q * (g + .075), -.62], [q * (g + .075), -.3], [q * (g + .08), .0]], .0035, .005, stuff(shade(c, .8)));
  for (const dy of [-.1, -.27, -.44]) F.stud(F.off(t + .002), g + .036, dy, .02, stuff('#f6efe0', { gloss: .4, power: 40 }));
  if (starred) star(F, t, mix(g + .08, w - .07, .5), -.18, .115, patch, rib);
}
export const P0 = (F: Wearer, t: number, x: number, dy: number): Point => F.on(F.off(t))(x, dy);
/** A five-pointed star of felt on a darker one. */
function star(F: Wearer, t: number, x: number, dy: number, r: number, c0: string, c1: string) {
  const f = F.off(t), z = front(f), p = [x, F.y + dy, z(x, F.y + dy)], Z = slopeAt(f, p, .06), X = unit(cross([0, 1, 0], Z));
  const Y = cross(Z, X);
  const R = (a: number) => {
    const s = PI / 5, b = ((a - PI / 2) % (2 * s) + 3 * s) % (2 * s) - s, q = sqrt(b * b + .004), k = .56 * sin(s);
    return k / (k * cos(q) + (1 - .56 * cos(s)) * sin(q));
  };
  const layers: [number, number, string][] = [[r, .018, c0], [r * .7, .03, c1]];
  for (const [q, h, m] of layers) F.add(sheet(80, 8, (u, v) => {
    const a = u * 2 * PI, l = R(a) * q * v, d = h * sqrt(max(0, 1 - v ** 6));
    return [0, 1, 2].map(j => p[j] + X[j] * cos(a) * l + Y[j] * sin(a) * l + Z[j] * d);
  }, true), { ...stuff(m, { low: .9 }), twoSided: true });
}
/** Pit Stop: a racing jacket: a stand collar, a zip, a pale stripe over the chest and down both arms, a number. */
function pitlane(F: Wearer, { c = '#e2566a', stripe = '#f5e9d2', dark = '#3a2030', under = '#efe9dc', number = 7 }: {
  c?: string; stripe?: string; dark?: string; under?: Under; number?: number
} = {}) {
  const { w, N, n, y } = F, t = .048, P = lin(stripe), D = lin(dark), yb = -.3, f0 = F.off(t);
  const path = [
    [N + .02, .15, -.02], [w - .12, .04, .03], [w + .06, -.07, .05], [w + .16, -.2, .04], [w + .2, -.45, .05], [w + .21, -.85, .1]
  ].map(([x, d, z]) => settle(f0, [x, y + d, z]));
  const tape = limb(path.map(p => [...p, .001]), 5), arm = (x: number, yy: number, z: number) => tape(abs(x), yy, z);
  const chest = (x: number, yy: number) => step(.002, -.003, F.armhole(x, yy)); beneath(F, under, 'tee', { reach: N + .05, low: -.015 });
  F.shell({
    t, neck: n + .125, gap: [[-.6, -.05], [.0, -.03], [-.02, .004], [.1, N * .95], [.3, N]],
    relief: (x, yy, z) =>
      .008 * step(
        N + .02, N + .1, abs(x)
      ) * step(.055, .04, arm(x, yy, z)) + (z > 0 ? .008 * chest(x, yy) * step(.05, .035, abs(yy - y - yb)) : 0) - .012 * exp(-((F.armhole(x, yy) / .016) ** 2))
  },
    stuff(c, {
      ...slick, gloss: .2, over: (s, col) => {
        const l = mix(.75, 1, step(-.85, -.3, s.y)), d = arm(s.x, s.y, s.z), q = s.z > 0 ? chest(s.x, s.y) : 0, e = s.y - y - yb;
        tint(col, P.map(v => v * l), max(step(.047, .042, d), q * step(.044, .039, abs(e))));
        tint(col, D, q * step(.042, .047, -e) * step(.066, .061, -e) * step(.042, .047, d));
      }
    }));
  F.lay3(f0, [
    [P0(F, t, .006, -.06), P0(F, t, .05, -.075), .022, 1], [P0(F, t, .02, .02), P0(F, t, .095, -.01), .028, 1],
    ...neckRows(F, .085, .036, [[30, .11, .02, .06], [50, .175, .06, .06], [80, .24, .1, .05], [120, .275, .12, .045], [180, .29, .13, .045]])
  ], stuff(shade(c, 1.08), { ...slick, gloss: .2 }), { slack: .09, calm: 14, lift: .007 });
  F.strip(F.off(t + .005), [[0, -.62], [0, -.3], [.0, .0]], .0075, .01, stuff(dark, { gloss: .3, power: 30 }));
  F.strip(F.off(t + .012), [[.002, .0], [.004, -.075]], .012, .008, { ...brass, c: lin('#c9c6c8') });
  if (number !== null) badge(F, { n: number, x: mix(.1, w, .5), y: y - .13, r: .066, t: t + .004 });
}
/** Shop Class: a work jacket worn open over a tee: a shirt collar, two pockets, brass buttons, stitched seams. */
function shop(F: Wearer, { c = '#176a63', under = '#efe8e2', button = brass }: Coat = {}) {
  const { w, N } = F, t = .046, g = .2 * w, m = stuff(c, { seam: w - .07 }), light = stuff(shade(c, 1.07), { low: .82 });
  beneath(F, under, 'tee', { reach: N + .1 }); F.shell({ t, gap: [[-.6, g], [-.1, g * 1.02], [.04, g * 1.2], [.16, N], [.3, N]] }, m);
  F.lay3(F.off(t + .004), neckRows(F, .065, .032, [
    [33, .12, -.06, .13, 34], [42, .17, -.06, .17, 45], [54, .21, .0, .175, 57], [68, .25, .04, .17], [88, .28, .085, .15], [115, .31, .12, .13],
    [180, .33, .14, .12]
  ]), light, { calm: 5 });
  for (const q of [-1, 1]) {
    F.strip(F.off(t - .004), [[q * (g + .07), -.62], [q * (g + .07), -.3], [q * (g + .075), -.04]], .004, .008, stuff(shade(c, .75)));
    F.strip(F.off(t - .002), [[q * (g + .08), -.115], [q * mix(g, w, .6), -.105], [q * (w - .1), -.1]], .004, .008, stuff(shade(c, .75)));
  }
  for (const dy of [-.08, -.25, -.42]) F.stud(F.off(t + .002), g + .035, dy, .02, button); flaps(F, t, mix(g, w, .3), -.15, .3 * w, .22, light, button);
}
export const rail = { lounge, overdue, frontrow, sheepskin, varsity, pitlane, shop, nightshift };

/** All of the above, for the wardrobe. */
export const clothes = {
  top: { crew, striped, hoodie, blouse, shirt }, coat: rail, with: { suspenders, bow, necklace, badge, cue, grip }, ear: { studs, hoops }, eye: { monocle }
};
