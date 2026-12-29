// The arcade at night: the five rivals of the third world, the streets behind them, and the few parts only they wear.
import type { Backdrop, Dyed, Look, Made, Material, Point, Relief, Sample } from './types';
import type { Edge, Wearer } from './kit/fabric';
import { abs, sin, cos, PI, max, min, sqrt, hypot, exp, floor, sign, clamp, mix, step, unit, cross, rand, ell, turn, smooth, sheet, roll, orb, lin } from './engine/clay';
import { cloth, hairOf, brass, scalp } from './engine/figure';
import { studio } from './engine/look';
import { RAD, plus, shade, stuff, stock, dressed } from './kit/fabric';
import { over, matt, lump } from './kit/finish';
import { turtle } from './kit/clothes';
import { faded } from './kit/hair';

interface Street {
  haze?: string; air?: number; at?: Point; blocks?: Point[]; tubes?: Tube[]; rings?: [number, number, number, string, number][]; floor?: number;
}
type Tube = [number, number, number, number, string, number];

// ---------------------------------------------------------------- light
const cyan = '#6fc4d6', pink = '#d987b4', amber = '#e8b45c', mint = '#86d6a6', violet = '#a596ec';
/** The studio at midnight: the same soft lamp, and two coloured tubes behind instead of the white ones. */
const lamps = (left: string, right: string, k = 2.6, q = k): Look => ({
  ...studio, key: { ...studio.key, c: [1.14, 1.06, 1.0] },
  rims: [{ d: [-1, .4, -.7], c: lin(left).map(v => v * k) }, { d: [1, .35, -.6], c: lin(right).map(v => v * q) }]
});
/** A thing that shines by itself in one muted colour. */
const lit = (c: string, k = .62, o: Material = {}): Dyed => {
  const C = lin(c);
  return {
    c: C, gloss: 0, rim: .3, deep: .2, bare: .5, noShadow: true, ...o, paint: (s, col) => {
      for (let j = 0; j < 3; j++) col[j] = C[j] * .5;
      s.tint = C;
      s.glow = k * (.62 + .5 * max(0, s.nx * s.vx + s.ny * s.vy + s.nz * s.vz));
    }
  };
};

/**
 * A street after dark, out of focus. Places run 0..1 across and 0..7/6 down.
 * `haze` the colour of the air behind the head; `blocks` dark houses [x0, x1, top, shade]; `tubes` [x, y, x, y, colour, strength];
 * `rings` [x, y, r, colour, strength].
 */
const street = ({ haze = violet, air = .1, at = [.5, .42], blocks = [], tubes = [], rings = [], floor: ground = .84 }: Street): Backdrop => {
  const A = lin(haze);
  const T = tubes.map(([a, b, c, d, k, s = 1]) => ({ a, b, u: c - a, z: d - b, q: 1 / max(1e-9, (c - a) ** 2 + (d - b) ** 2), c: lin(k).map(v => v * s) }));
  const R = rings.map(([a, b, r, k, s = 1]) => ({ a, b, r, c: lin(k).map(v => v * s) }));
  const add = (c: Point, k: Point, d2: number) => {
    if (d2 > .03) return;
    const e = .5 * exp(-d2 / 5.5e-5) + .13 * exp(-d2 / 9e-4) + .05 * exp(-d2 / 8e-3);
    c[0] += k[0] * e;
    c[1] += k[1] * e;
    c[2] += k[2] * e;
  };
  return (x, y, c) => {
    const Y = y * 7 / 6, g = step(0, ground, Y); c[0] = mix(.013, .05, g); c[1] = mix(.013, .032, g); c[2] = mix(.042, .1, g);
    for (const [x0, x1, top, s] of blocks) {
      const k = step(-.006, .006, min(x - x0, x1 - x, Y - top));
      if (k) { const e = s * mix(1, .7, step(top, ground, Y)); c[0] = mix(c[0], .03 * e, k); c[1] = mix(c[1], .026 * e, k); c[2] = mix(c[2], .072 * e, k); }
    }
    const v = hypot((x - at[0]) * 1.05, Y - at[1]), h = air * exp(-v * v / .1); for (let j = 0; j < 3; j++) c[j] += A[j] * h;
    const f = Y > ground ? 1 : 0, Q = f ? 2 * ground - Y : Y, w = c.slice(), l = [0, 0, 0];
    if (f) {
      const m = step(ground, ground + .16, Y);
      for (let j = 0; j < 3; j++) w[j] = mix(w[j], [.018, .016, .046][j] + A[j] * h * .4, m);
    }
    for (const { a, b, u, z, q, c: k } of T) { const t = clamp(((x - a) * u + (Q - b) * z) * q); add(l, k, (x - a - u * t) ** 2 + (Q - b - z * t) ** 2); }
    for (const { a, b, r, c: k } of R) add(l, k, (hypot(x - a, Q - b) - r) ** 2);
    const dim = (f ? mix(.3, 1, step(ground + .035, ground, Y)) * step(ground + .3, ground, Y) : 1);
    const edge = 1 - .45 * step(.45, .85, hypot((x - .5) * 1.05, Y - .5)); for (let j = 0; j < 3; j++) c[j] = (w[j] + l[j] * dim) * edge;
  };
};
/** An outline of tubes through points. */
const path = (P: Point[], colour: string, s: number, shut?: boolean): Tube[] => P.slice(shut ? 0 : 1).map((p, i) => {
  const a = shut ? P[(i + P.length - 1) % P.length] : P[i];
  return [a[0], a[1], p[0], p[1], colour, s];
});

// ---------------------------------------------------------------- tools
/** Something drawn on, or seen over, all of the head: fn(s, col, material) after its own paint. */
const veiled = (S: Made, fn: (s: Sample, col: Point, mat: Material) => void) => {
  const was = S.through;
  S.through = mat => { if (mat.glass) return mat; const m = was ? was(mat) : mat; return over(m, (s, col) => fn(s, col, mat)); };
};
/** What a glass does to the colour behind it at (x, y), `e` of the way to its rim. */
type Tint = (s: Sample, col: Point, x: number, y: number, e: number, mat: Material) => void;
/** Coloured glass before the face: `Z(x)` how far forward it stands, `edge(x, y)` 0 in its middle and 1 at its rim. */
const glass = (S: Made, Z: (x: number) => number, edge: Relief, tint: Tint) => {
  const M = turn([S.pose?.pitch ?? 0, S.pose?.yaw ?? 0, S.pose?.roll ?? 0]);
  veiled(S, (s, col, mat) => {
    if (s.z < 0) return;
    const lx = s.vx * M[0] + s.vy * M[1] + s.vz * M[2], ly = s.vx * M[3] + s.vy * M[4] + s.vz * M[5], lz = s.vx * M[6] + s.vy * M[7] + s.vz * M[8];
    let x = s.x, y = s.y, d = 0;
    for (let k = 0; k < 2; k++) {
      d = (Z(x) - s.z) / lz;
      x = s.x + lx * d;
      y = s.y + ly * d;
    }
    if (d < 0) return; const e = edge(x, y); if (e < 1) tint(s, col, x, y, e, mat);
  });
};

// ---------------------------------------------------------------- what is only worn here
/** A short jacket with a high collar that stands open, piped with light: `left` and `right` its two colours. */
const midnight = (F: Wearer, { c = '#2c3364', left = pink, right = cyan, under: { roll: under = '#1d2042' } = {}, high = 1 }: {
  c?: string; left?: string; right?: string; under?: { roll?: string }; high?: number
} = {}) => {
  const { w, N, n } = F, t = .05, g = .2 * w, f = F.off(t), P = F.on(f), m = stuff(c, { seam: w - .07, low: .5 });
  F.inner = .01; F.layer(F.off(.01), N + .2, stuff(under, { low: .6 }), .2); turtle(F, shade(under, 1.06), { t: .01, folds: 1 });
  F.shell({ t, neck: n + .095, gap: [[-.6, g * .5], [-.2, g * .7], [.0, g], [.16, N], [.3, N]] }, m);
  const rows = [
    [33, .05, .16, .185, .085], [48, .14, .36 * high, .235, .085], [66, .19, .43 * high, .25, .085], [92, .23, .45 * high, .24, .08],
    [125, .26, .44 * high, .22, .08], [180, .27, .43 * high, .21, .08]
  ];
  const inn = rows.map(([a, i, , , r]) => F.ring(a, n + r, i)), out = rows.map(([a, , o, R]) => F.ring(a, n + R, o));
  const low = [[g * .42, -.62, .056], [g * .5, -.45, .058], [g * .58, -.3, .062], [g * .7, -.17, .072], [g * .88, -.06, .082]];
  F.lay3(f, [
    ...low.map(([x, d, u]): Edge => [P(x, d), P(x + u, d + .01), .032, 1]), ...rows.map((_, i): Edge => [inn[i], out[i], .036, 0])
  ], stuff(shade(c, 1.06), { low: .6 }), { across: 24, calm: 4 });
  for (const q of [-1, 1]) {
    const K = [
      ...low.map(([x, d, u]) => plus(P(x + u - .004, d + .01), [0, 0, .024])), ...out.map(p => plus(p, [0, .004, .012]))
    ].map(([x, y, z]) => [q * x, y, z, .0105, .0105]);
    F.add(roll(K, { n: 5, round: 10 }), lit(q < 0 ? left : right, .5));
    F.strip(F.off(t), [[q * (w - .1), .0], [q * (w - .075), -.2], [q * (w - .09), -.4], [q * (w - .1), -.6]], .007, .009, lit(q < 0 ? left : right, .22));
  }
};
/** Shaved sides and one long heavy sweep that falls beside the face. */
const sweep = (F: Wearer, { c = F.S.hair.c, end = .0, tips }: { c?: string; end?: number; tips?: string } = {}) => {
  const { S, H } = F, s = scalp(S), hair = hairOf(c, { gloss: .24, power: 16, root: .5, tip: 1.22 });
  const deep = hairOf(shade(c, .72), { root: .5, tip: 1.1 }), pale = hairOf(tips ?? shade(c, 1.2), { root: .6, tip: 1.15, gloss: .24 });
  const on = (a: number, e: number, l: number, u: number, d?: number): Point => [...s.round([a, e, l]), u, d ?? u * .7];
  const at = (a: number, y: number, R: number, u: number, d?: number): Point => [...s.pillar(a, y, R), u, d ?? u * .66], w = { ribs: 7, deep: .12 };
  const fall = (a0: number, e0: number, a1: number, e1: number, A: number, R: number, y1: number, u: number, mat: Material) => H(s.free([
    on(a0, e0, -.01, u * .3), on(mix(a0, a1, .35), mix(e0, e1, .3) + 8, .07, u * .85), on(a1, e1, .115, u), at(A - 8, .72, R + .02, u * 1.04),
    at(A, .52, R + .03, u), at(A + 3, mix(.52, y1, .5), R + .02, u * .86), at(A, y1 + .07, R - .005, u * .55), at(A - 6, y1, R - .04, u * .12)
  ], w), mat);
  fall(-30, 74, 86, 62, 108, .33, end + .16, .09, deep); fall(-40, 62, 74, 56, 90, .345, end + .06, .088, deep);
  fall(-48, 50, 60, 50, 76, .35, end, .086, hair);
  fall(-46, 38, 44, 44, 66, .345, end + .07, .076, pale); fall(-42, 27, 26, 35, 58, .335, end + .19, .06, hair);
  H(s.free([on(-52, 58, 0, .03), on(-40, 78, .09, .08), on(60, 82, .13, .09), on(92, 52, .12, .086), at(98, .62, .38, .07), at(100, .5, .37, .02)], w), hair);
  H(s.lock([
    [-40, 21, -.01, .012], [-24, 31, .075, .03], [4, 32, .125, .036], [30, 20, .13, .03], [48, 2, .11, .018], [54, -12, .09, .004]
  ], { ribs: 4 }), pale);
};
/** Headphones worn as they should be: a band over the head, two big cups with a ring of light. */
const cans = (F: Wearer, { c = '#2a2d52', pad = '#1c1e3a', glow = amber, r = .125, out = .05, high = .1, z = -.03, y = .44, mic, one }: {
  c?: string; pad?: string; glow?: string; r?: number; out?: number; high?: number; z?: number; y?: number; mic?: number; one?: number
} = {}) => {
  const { S, head: H } = F, ex = S.face.w + out, shell = { ...cloth(c, { gloss: .25, power: 22, low: 1 }), rim: 1.3 };
  const soft = cloth(pad, { gloss: .1, power: 10, low: 1 }), G = lin(glow), I = lin(c);
  for (const q of one ? [one] : [-1, 1]) {
    const N = unit([q * .82, .02, .62]), X = unit(cross([0, 1, 0], N)), Y = cross(N, X), p = [q * ex, y, z];
    const at = (a: number, R: number, h: number): Point => [0, 1, 2].map(j => p[j] + (X[j] * cos(a) + Y[j] * sin(a) * 1.12) * R * r + N[j] * h * r);
    const K = smooth([[0, .5], [.35, .5], [.6, .47], [.68, .4], [.8, .4], [.95, .28], [1.02, .04], [.98, -.22], [.8, -.34]], 4);
    H(sheet(40, K.length - 1, (u, v, i, j) => at(-u * 2 * PI, K[j][0], K[j][1]), true), {
      ...shell, twoSided: true, paint: (s, col) => {
        const P = [s.x - p[0], s.y - p[1], s.z - p[2]], u = P[0] * X[0] + P[1] * X[1] + P[2] * X[2];
        const w = (P[0] * Y[0] + P[1] * Y[1] + P[2] * Y[2]) / 1.12, R = hypot(u, w) / r, k = step(.6, .65, R) * step(.8, .75, R);
        for (let j = 0; j < 3; j++) col[j] = mix(I[j], G[j] * .5, k); s.tint = G; s.glow = .5 * k + .05 * exp(-(((R - .7) / .22) ** 2));
      }
    });
    H(roll([...Array(14)].map((_, i) => [...at(-i * PI / 7, .86, -.52), r * .32, r * .28]), { out: () => N, closed: true, n: 3, round: 14 }), soft);
  }
  const top = 1 + high;
  const B = [
    [-1, .06], [-1, .3], [-.86, .62], [-.5, .9], [0, 1], [.5, .9], [.86, .62], [1, .3], [1, .06]
  ].map(([a, h]) => [a * (ex + .035), mix(y, top, h), z - .02]);
  H(roll(B.map(p => [...p, .034, .017]), { out: p => unit([p[0], p[1] - .5, 0]), n: 7, round: 18, square: 3 }), shell);
  H(roll(B.slice(2, 7).map(p => [p[0] * .955, p[1] - .02, p[2], .038, .02]), { out: p => unit([p[0], p[1] - .5, 0]), n: 7, round: 16, square: 2.6 }), soft);
  if (one) { const x = -one * (ex + .012); H(orb([x, y + .07, z - .02], [.032, .075, .06], 20, 14), soft); }
  if (mic) {
    const q = mic, m = S.mouth;
    const K = [[q * (ex + .02), y - .08, z + .06], [q * (ex + .0), .27, .12], [q * .22, .15, .3], [q * .135, m.y - .055, .37]];
    const steel = { c: lin('#5b608c'), gloss: .6, power: 26, deep: .7, rim: 1.3 };
    H(roll(K.map(p => [...p, .009, .009]), { n: 7, round: 10 }), steel);
    H(orb([K[3][0] - q * .012, K[3][1], K[3][2] + .004], [.034, .022, .022], 18, 12), soft);
    H(orb([K[3][0] + q * .024, K[3][1] + .002, K[3][2] + .012], [.007, .007, .007], 10, 8), lit(cyan, .7));
  }
};
/** Locs held back by a band, bursting up behind it and falling where they like. */
const burst = (F: Wearer, { c = F.S.hair.c, grey, rings: gold = [3, 14] }: { c?: string; grey?: string; rings?: number[] } = {}) => {
  const { S, H } = F, s = scalp(S), dark = hairOf(c, { gloss: .22, power: 14, root: .7, tip: 1.3 });
  const ash = grey ? hairOf(grey, { gloss: .2, root: .7, tip: 1.2 }) : dark, r = rand(11);
  const [m, hole] = s.cap([[0, .84], [30, .82], [46, .77], [56, .69], [64, .58], [74, .44], [92, .42], [100, .4], [130, .2], [180, .1]]);
  H(m, {
    ...dark, hole, twoSided: true, paint: (_, v) => {
      for (let j = 0; j < 3; j++) v[j] = dark.c[j] * .5;
    }
  });
  const rope = (K: Point[], w: number, mat: Material = dark) => H(s.own(roll(K.map((p, i) => [...p, w * (i ? i === K.length - 1 ? .8 : 1 : .8)]), {
    n: 4, round: 16, ribs: 2, deep: .32, twist: 34, blunt: 1, out: s.out
  })), mat);
  for (let i = 0; i < 9; i++) {
    const x = mix(-.88, .88, i / 8), k = (f: number) => { const q = sqrt(1 - x * x * .98); return s.at([x, sin(f * RAD) * q, cos(f * RAD) * q], .012); };
    rope([27, 36, 48, 62, 78].map(f => k(f + 6 * abs(x))), .036, i === 2 ? ash : dark);
  }
  let n = 0;
  for (const [row, cnt, out, up] of [[0, 8, .2, .17], [1, 7, .15, .27], [2, 5, .04, .33]]) for (let i = 0; i < cnt; i++) {
    const a = mix(-1, 1, cnt < 2 ? .5 : i / (cnt - 1)) * (row === 2 ? .7 : 1), j = r() - .5;
    const b = [a * .2, .98 - .06 * a * a, -.14 - .06 * row], X = a * (.3 + out + .05 * j), top = 1.02 + up * (1 - .6 * a * a) + .05 * j;
    const end = [X * 1.12, top - (.07 + .26 * abs(a) ** 1.5) + .06 * j - .03 * row, -.02 - .05 * row + .06 * j];
    const K = [b, [mix(b[0], X, .35), mix(b[1], top, .75), b[2] + .01], [X * .82, top, -.09 - .04 * row], [X * 1.05, mix(top, end[1], .5), end[2] - .02], end];
    rope(K, .058 - .006 * r(), n === 5 ? ash : dark);
    if (gold.includes(n)) {
      const p = K[3], T = unit(plus(end, K[2], -1));
      const A = unit(cross(T, [0, 0, 1])), B = cross(T, A);
      H(roll([...Array(12)].map((_, i) => {
        const a = i * PI / 6;
        return [...plus(plus(p, A, cos(a) * .065), B, sin(a) * .065), .028, .014];
      }), { out: q => unit(plus(q, p, -1)), closed: true, n: 2, round: 12, square: 3 }), brass);
    }
    n++;
  }
};
/** One curved pane of glowing glass from temple to temple. */
const glow = (F: Wearer, { c = mint, frame = '#2b3160', rx = .262, ry = .088, dy = 0, k = 1 }: {
  c?: string; frame?: string; rx?: number; ry?: number; dy?: number; k?: number
} = {}) => {
  const { S, head: H } = F, e = S.eye, cy = e.y + dy;
  const z0 = max((e.z ?? .235) + (e.ball ?? .088) + .046, S.zf(0, cy) + .03, S.zf(0, cy - ry * .6) + .006);
  const Z = (x: number) => z0 - 1.15 * max(0, abs(x) - .05) ** 2, C = lin(c), TAU = 2 * PI, n = 3.6;
  const form = (t: number): Point => {
    const a = t * TAU, x = rx * sign(cos(a)) * abs(cos(a)) ** (2 / n), y = ry * sign(sin(a)) * abs(sin(a)) ** (2 / n);
    return [x, y * (1 - .12 * (x / rx) ** 2) + (y < 0 ? .042 * exp(-((x / .055) ** 2)) : 0)];
  };
  const edge = (x: number, y: number) => {
    const v = (y - cy) / (1 - .12 * (x / rx) ** 2), low = v < 0 ? ry - .042 * exp(-((x / .055) ** 2)) : ry;
    return (abs(x / rx) ** n + abs(v / low) ** n) ** (1 / n);
  };
  const W = [.74, 1, .86];
  glass(S, Z, edge, (s, col, x, y, q, m) => {
    const v = m.eye ? 0 : .42;
    for (let j = 0; j < 3; j++) col[j] = mix(col[j] * W[j], [.15, .5, .37][j], v) * (1 - .2 * step(.85, 1, q));
    const u = x / rx * 3 + (y - cy) / ry * .5, line = step(1.1, 1.2, u) * step(1.75, 1.65, u) + step(1.9, 1.96, u) * step(2.12, 2.06, u);
    const g = k * (.04 + .22 * q ** 7 + .06 * step(.2, -1, (y - cy) / ry)) + .06 * line;
    s.glow = s.glow * .8 / max(.3, 1) + g; s.tint = [mix(1, C[0], .85), mix(1, C[1], .85), mix(1, C[2], .85)]; s.gloss *= .5;
  });
  const mat = { ...cloth(frame, { gloss: .3, power: 24, low: 1 }), glass: true, rim: 1.3 };
  const P = [...Array(56)].map((_, i) => form(i / 56)), out = (p: Point) => unit([2.3 * p[0], .02, 1]);
  H(roll(P.map(([x, y]) => [x, cy + y, Z(x), .0095, .014]), { out, closed: true, n: 2, round: 12, square: 2.6 }), mat);
  H(roll(P.map(([x, y]) => [x * .985, cy + y * .95, Z(x) + .012, .0042, .005]), { out, closed: true, n: 2, round: 8 }), { ...lit(c, .7), glass: true });
  for (const q of [-1, 1]) {
    const x1 = F.S.face.w + .02;
    H(roll([
      [rx - .012, cy, Z(rx) + .004], [mix(rx, x1, .7) + .012, cy, Z(rx) - .05], [x1 + .012, cy + .004, .08], [x1 + .014, cy, -.06]
    ].map(([x, y, z]) => [q * x, y, z, .034, .014]), { out: () => [q, 0, .5], n: 5, round: 14, square: 3 }), mat)
  }
};
/** A glass for one eye with a target in it, held by an arm from the ear. */
const target = (F: Wearer, { c = amber, eye = 1, r = .098, frame = '#4a3a26' }: { c?: string; eye?: number; r?: number; frame?: string } = {}) => {
  const { S, head: H } = F, e = S.eye, X = eye * e.x, Y = e.y + .004;
  const zs = [...Array(16)].map((_, i) => S.zf(X + sin(i * PI / 8) * r, Y + cos(i * PI / 8) * r) || 0);
  const z = max(...zs.map(v => min(v, .36)), (e.z ?? .235) + .13), t = eye * .16, N = unit([t, 0, 1]), Z = (x: number) => z - (x - X) * t;
  const C = lin(c), edge = (x: number, y: number) => hypot(x - X, y - Y) / r, W = [1, .74, .4];
  glass(S, Z, edge, (s, col, x, y, q) => {
    const dx = abs(x - X) / r, dy = abs(y - Y) / r, tick = step(.05, .025, min(dx, dy)) * step(.56, .6, max(dx, dy));
    const ring = step(.03, .012, abs(q - .72)) * step(.2, .24, min(dx, dy));
    for (let j = 0; j < 3; j++) col[j] *= W[j];
    s.gloss *= .5; s.glow = s.glow * .8 + .075 + .16 * q ** 6 + .6 * max(tick, ring); s.tint = [mix(1, C[0], .8), mix(1, C[1], .8), mix(1, C[2], .8)];
  });
  const m = { ...cloth(frame, { gloss: .5, power: 24, low: 1 }), glass: true, rim: 1.4 };
  const ring = (R: number, d: number, dz: number, mat: Material) => H(roll([...Array(20)].map((_, i) => {
    const a = i * PI / 10, x = X + sin(a) * R;
    return [x, Y + cos(a) * R, Z(x) + dz, d, d * 1.2];
  }), { out: () => N, closed: true, n: 2, round: 12 }), mat);
  ring(r + .006, .0125, 0, m); ring(r + .002, .005, .015, { ...lit(c, .7), glass: true });
  const x1 = S.face.w + .02;
  H(roll([
    [X + eye * (r + .004), Y + .02, Z(X + eye * r)], [eye * (x1 - .012), Y + .03, .2], [eye * (x1 + .012), Y + .02, .08], [eye * (x1 + .02), Y - .0, -.02]
  ].map(p => [...p, .016, .009]), { out: () => [eye, 0, .6], n: 6, round: 12, square: 3 }), m);
};
/** A dark curved screen where the face would be. It shows a face of its own, and winks. */
const EYES = [['.###.', '#.###', '#####', '#####', '.###.'], ['.###.', '#...#', '#####', '#...#', '.###.']];
const WINK = ['.....', '.....', '#...#', '.###.', '.....'];
const SMILE = ['#...........##', '##.........##.', '.##.##.##.##..', '..#########...'];
const screen = (F: Wearer, { a = cyan, b = pink, rim = violet, cy = .455, rx = .25, ry = .33, z0 = .37, p = .034 }: {
  a?: string; b?: string; rim?: string; cy?: number; rx?: number; ry?: number; z0?: number; p?: number
} = {}) => {
  const { S, head: H } = F, n = 3, TAU = 2 * PI, A = lin(a), B = lin(b), deep = lin('#0b0d22'), mid = lin('#20275a');
  const wide = (y: number) => 1 - .16 * step(.1, -1, y) - .04 * step(.4, 1, y);
  const at = (u: number, v: number, h = 0): Point => {
    const q = u * TAU, x0 = sign(cos(q)) * abs(cos(q)) ** (2 / n), y0 = sign(sin(q)) * abs(sin(q)) ** (2 / n), y = y0 * v, x = x0 * v * wide(y);
    return [x * (rx + h), cy + y * (ry + h), z0 - .16 * x * x - .1 * y * y + (h ? -.01 : 0)];
  };
  const cell = (rows: string[], x: number, y: number) => {
    const i = floor(x), j = floor(y);
    if (j < 0 || j >= rows.length || rows[j][i] !== '#') return 0;
    const u = abs(x - i - .5), v = abs(y - j - .5);
    return step(.5, .42, max(u, v));
  };
  const soft = (rows: string[], x: number, y: number) => {
    let g = 0;
    rows.forEach((r, j) => [...r].forEach((q, i) => { if (q === '#') { const d = (x - i - .5) ** 2 + (y - j - .5) ** 2; if (d < 9) g += exp(-d / 1.1); } }));
    return min(1, g * .5);
  };
  const mark = (s: Point, x: number, y: number, rows: string[], x0: number, y0: number, size: number, C: Point) => {
    const u = (x - x0) / size, v = (y0 - y) / size;
    if (u < -2 || v < -2 || u > rows[0].length + 2 || v > rows.length + 2) return;
    const k = cell(rows, u, v) * .74 + .16 * soft(rows, u, v);
    for (let j = 0; j < 3; j++) s[j] += C[j] * k;
  };
  H(sheet(64, 22, (u, v) => at(u, v), true), {
    winks: [-.07, .39, .29, .74], gloss: .035, power: 60, deep: .2, rim: .5, twoSided: true, paint: (s, col) => {
      const x = s.x, y = s.y, q = hypot(x / rx, (y - cy) / ry), g = [0, 0, 0];
      for (let j = 0; j < 3; j++) col[j] = mix(mid[j], deep[j], step(.1, 1, q)) * (.86 + .14 * cos(y * TAU / .0145));
      const pe = p * .9, e = S.eye.y + .008 + 2.5 * pe;
      mark(g, x, y, EYES[0], -.188, e, pe, B);
      mark(g, x, y, S.shut ? WINK : EYES[1], .034, e, pe, A);
      mark(g, x, y, SMILE, -.2, .335, p * .84, x < 0 ? B : A); const m = step(-.12, .12, x);
      if (y < .4) {
        const l = hypot(...g);
        for (let j = 0; j < 3; j++) g[j] = l && mix(B[j], A[j], m) * l / hypot(...[0, 1, 2].map(k => mix(B[k], A[k], m)));
      }
      const w = x * 5.2 + (y - cy) * 3.4, sheen = step(.95, 1.05, w) * step(1.75, 1.5, w) * step(cy - .02, cy + .14, y) * .045;
      s.glow = 1; s.tint = g.map((v, j) => v * .86 + sheen * [.8, .85, 1][j]);
    }
  });
  const R = [...Array(44)].map((_, i) => at(i / 44, 1, .006));
  H(roll(R.map(p => [...p, .024, .03]), {
    closed: true, n: 2, round: 14, out: q => unit([q[0], q[1] - cy, .25])
  }), { ...cloth('#232650', { low: 1, gloss: .3, power: 20 }), rim: 1.3 });
  H(roll(R.map(([x, y, z]) => [x * 1.02, cy + (y - cy) * 1.015, z + .024, .0055, .0055]), { closed: true, n: 2, round: 8 }), lit(rim, .55));
  // a plain dark cap behind it, so that nobody can look past the glass
  H(orb([0, cy, .02], [rx + .03, ry + .06, .26], 30, 20), cloth('#1a1d40', { low: 1, deep: .3 }));
  H(orb([0, .06, .03], [.2, .26, .17], 30, 20), { ...cloth('#1f2248', { low: 1, deep: .3 }), throat: true });
};
stock({ coat: { midnight }, hair: { sweep, burst }, with: { cans }, glasses: { glow, screen }, eye: { target } });

// ---------------------------------------------------------------- the five
const smile = (up: Point, lo: Point) => ({ up: [-1, -.5, 0, .5, 1].map((u, i) => [u, up[i]]), lo: [-1, -.5, 0, .5, 1].map((u, i) => [u, lo[i]]) });
const five = {
  // Half a head of hair and all of the nerve.
  vex: faded(dressed({
    skin: '#f4c9b4', blush: '#d9607a', lip: '#a83468', blushK: .32, noseK: .7, lipK: .88, lipGloss: .3, lidTone: '#8a4f8c', lidK: .5, hair: { c: '#ba6089' },
    face: {
      earSize: [.92, .01], w: .268, midY: .43, jaw: .156, jawR: .07, jawY: .215, chin: .078, chinH: .06, chinOut: .02, low: .06, neck: .108, cheekX: .182,
      cheekY: .4, cheek: 1.3, apple: .35, appleY: .3, ridge: .6, socket: .8, noseW: .023, noseY: .337, tip: .031, noseOut: .01, bridge: .019, wing: .6,
      wingK: .04, wingY: .004, fold: .5, calm: .8, strokes: 90, foldX: .004, crow: .5, crease: 1.2,
      shape: [[0, .96], [.12, .98], [.24, 1], [.36, .985], [.46, 1.01], [.6, 1.01], [.7, 1.02], [.84, 1.07], [1, 1.24]]
    },
    eye: {
      x: .127, y: .475, w: .088, ball: .086, up: [[-1, -.006], [-.55, .026], [0, .043], [.5, .046], [1, .021]],
      lo: [[-1, -.006], [-.5, -.019], [0, -.019], [.5, -.006], [1, .017]], iris: '#7a4a1c', irisLow: '#e0a850', r: .045, tilt: .012, lash: .0115, wing: .032,
      ink: '#1c1024', squintR: .12
    },
    mouth: { y: .196, w: .12, x: -.004, ...smile([.046, .014, .003, -.001, .004], [.04, -.022, -.026, -.016, .0]), lipU: .012, lipL: .017 },
    brow: {
      c: '#4a2a4e', l: [[.05, .59, .013], [.09, .622, .0195], [.145, .652, .018], [.198, .644, .011], [.24, .608, .004]],
      r: [[.05, .566, .013], [.09, .575, .0195], [.145, .588, .018], [.2, .582, .011], [.236, .56, .004]], d: .015
    },
    body: { w: .52, y: -.38, d: .125, chest: .27, creased: .6 }, pose: { yaw: .11, roll: .055, pitch: -.01, body: -.18, tall: .94, lift: .02 },
    view: { cx: .01, cy: .285, side: 1.5 }, square: { cx: .02, cy: .38, side: 1.64 }, crop: { cx: .035, cy: .585, side: 1.3 }, look: lamps(cyan, pink),
    back: street({
      haze: '#8a5aa8', air: .16, blocks: [[-.1, .2, .5, 1.3], [.78, 1.1, .56, 1.2]], rings: [[.16, .3, .2, cyan, .55], [.16, .3, .035, cyan, .4]], tubes: [
        ...[0, 1, 2, 3].map((i): Tube => {
          const a = i * PI / 4 + .2;
          return [.16 - .2 * cos(a), .3 - .2 * sin(a), .16 + .2 * cos(a), .3 + .2 * sin(a), cyan, .28];
        }), [.16, .5, .08, .84, cyan, .3], [.16, .5, .24, .84, cyan, .3],
        ...path([
          [.82, .3], [.82, .22], [.88, .22], [.88, .17], [.94, .17], [.94, .22], [1.0, .22], [1.0, .3]
        ], amber, .5),
        ...path([[.8, .56], [.8, .84]], pink, .5), [.9, .62, .9, .84, pink, .35]
      ]
    }),
  }, {
    coat: ['midnight', { under: { roll: '#1d2042' } }], hair: ['sweep', { tips: '#de9482' }], ear: ['studs', { c: cyan, r: .013 }],
    with: ['cue', { light: cyan, a: [.24, -.95, -.5], b: [-.68, .96, -.5], butt: .7 }]
  }), '#3a2648'),
  // Drops the needle, then the eight.
  kilo: dressed({
    skin: '#8c5636', blush: '#a34a30', lip: '#80403a', blushK: .36, noseK: 1, lipK: .5, lidTone: '#5e321e', lidK: .3, hair: { c: '#241a20' },
    face: {
      w: .31, midY: .4, jaw: .222, jawR: .118, jawY: .24, chin: .115, chinH: .074, neck: .205, cheekX: .185, cheekY: .36, cheek: 1.25, apple: 1.45,
      appleY: .305, noseW: .064, noseY: .325, tip: .05, noseOut: .004, bridge: .036, wing: 1.45, fold: 1.4, foldX: .016, crow: 1.5, pouch: .8, hood: .5,
      ridge: 1.05, shape: [[0, 1.02], [.2, 1.06], [.4, 1.04], [.6, 1], [1, .98]]
    },
    eye: {
      x: .132, y: .475, w: .074, ball: .084, up: [[-1, 0], [-.55, .028], [0, .04], [.5, .03], [1, -.004]],
      lo: [[-1, 0], [-.5, -.006], [0, -.007], [.5, -.006], [1, -.004]], iris: '#3a2010', irisLow: '#8e5628', r: .042, lash: .0062, ink: '#140c0c'
    },
    mouth: { y: .195, w: .15, x: .004, ...smile([.036, .004, -.004, .006, .042], [.03, -.05, -.07, -.05, .036]), lipU: .013, lipL: .02, teeth: .72 },
    brow: {
      c: '#1c1216', l: [[.05, .588, .02], [.095, .614, .029], [.16, .618, .028], [.22, .588, .017], [.25, .56, .008]],
      r: [[.05, .596, .02], [.095, .626, .029], [.16, .634, .028], [.22, .604, .017], [.25, .574, .008]], d: .022, ribs: 5
    },
    body: { w: .74, y: -.37, d: .2, chest: .34 }, pose: { yaw: -.09, roll: -.05, pitch: .0, body: .12, tall: .95 },
    view: { cx: .02, cy: .34, side: 1.72 }, square: { cx: .02, cy: .47, side: 1.8 }, crop: { cx: 0, cy: .6, side: 1.5 }, look: lamps(pink, amber),
    back: street({
      haze: '#a0607a', air: .14,
      tubes: [.04, .13, .22, .31, .69, .78, .87, .96].map((x, i) => [x, .84, x, .84 - [.3, .5, .36, .24, .28, .56, .42, .62][i], i % 2 ? pink : amber, .5])
    }),
  }, {
    coat: ['varsity', { star: false, c: '#42357c', sleeves: '#292450', rib: '#2c2656', stripe: amber, under: '#1d1a34' }],
    with: [['cans', { high: .075, r: .15, out: .05 }], ['grip', {
      side: 1, light: pink, at: [-.625, -.24, .36], size: 1.08, sleeve: '#292450', low: .5, lean: .03
    }]],
    hair: ['burst', { grey: '#8a7f8e' }], beard: ['short', { thin: .22, c: '#241a20', grey: '#8d8490', greyK: .16 }]
  }),
  // Sees the line before the balls stop rolling.
  nova: matt(dressed({
    skin: '#c39070', blush: '#bd5a48', lip: '#9c3f5c', blushK: .3, noseK: .8, lipK: .85, lipGloss: .28, lidTone: '#6c5a80', lidK: .4, hair: { c: '#b6aecb' },
    face: {
      w: .292, midY: .42, jaw: .166, jawR: .09, jawY: .25, chin: .07, chinH: .062, low: .068, neck: .12, cheekX: .2, cheekY: .385, cheek: 1.3, apple: .9,
      ridge: .2, socket: .1, noseW: .033, noseY: .34, tip: .035, noseOut: -.008, bridge: .022, wing: .8, wingK: .045, fold: .6, crow: .9, pouch: .5, crease: .5,
      hood: .5, shape: [[0, .95], [.14, .97], [.3, 1.02], [.42, 1.04], [.6, .99], [1, .98]]
    },
    eye: {
      x: .136, y: .47, w: .082, ball: .09, up: [[-1, -.008], [-.55, .02], [0, .034], [.5, .032], [1, .008]],
      lo: [[-1, -.008], [-.5, -.022], [0, -.024], [.5, -.016], [1, .006]], iris: '#33684e', irisLow: '#a6deb4', r: .044, tilt: .004, lash: .009, wing: .012,
      ink: '#1a1218'
    },
    mouth: { y: .2, w: .112, x: 0, ...smile([.014, .0, -.004, .0, .015], [.013, -.001, -.0062, -.001, .014]), lipU: .018, lipL: .025, teeth: -.3 },
    brow: {
      c: '#7d7298', l: [[.052, .59, .012], [.1, .602, .019], [.16, .602, .017], [.21, .584, .01], [.24, .562, .005]],
      r: [[.052, .594, .012], [.1, .61, .019], [.16, .614, .017], [.21, .596, .01], [.24, .572, .005]], d: .013
    },
    body: { w: .56, y: -.38, d: .14, chest: .29, creased: .6 }, pose: { yaw: -.13, roll: -.025, pitch: -.035, body: .16, tall: .93, lift: .02 },
    view: { cx: 0, cy: .28, side: 1.5 }, square: { cx: 0, cy: .35, side: 1.58 }, crop: { cx: 0, cy: .52, side: 1.18 }, look: lamps(mint, violet),
    back: street({
      haze: '#3f8a86', air: .14, blocks: [[-.1, .13, .3, 1.2], [.87, 1.1, .36, 1.2]],
      tubes: [
        [-.05, .08, .4, .5, mint, .35], [1.05, .06, .62, .46, mint, .35], [-.05, .34, .3, .66, violet, .35], [1.05, .3, .72, .62, violet, .35],
        ...path([[-.02, .3], [.13, .3], [.13, .84]], cyan, .4), ...path([[1.02, .36], [.87, .36], [.87, .84]], cyan, .4)
      ]
    }),
  }, {
    coat: ['pitlane', { number: null, c: '#242a5a', stripe: '#2b6762', dark: '#1b1f42', under: '#20244a' }], hair: ['bob', { end: .1 }], glasses: 'glow',
    with: ['cue', { light: mint, a: [-.2, -.95, -.5], b: [.66, .95, -.5] }]
  })),
  // Nobody has seen the face. The mask is having a good time.
  glitch: dressed({
    mask: true, skin: '#e4b184', blush: '#d15a40', lip: '#a8443c', hair: { c: '#241a20' }, face: { w: .275, jaw: .18, chin: .09, neck: .15 },
    eye: {
      x: .12, y: .555, w: .08, up: [[-1, 0], [0, .04], [1, 0]], lo: [[-1, 0], [0, -.02], [1, 0]], iris: cyan, irisLow: cyan, r: .04, lash: .006
    }, mouth: { y: .2, w: .1, ...smile([0, 0, 0, 0, 0], [0, 0, 0, 0, 0]) }, brow: { c: '#241a20', p: [] },
    body: { w: .62, y: -.38, d: .16, chest: .3 }, pose: { yaw: .1, roll: -.06, pitch: .02, body: -.1, tall: .95 },
    view: { cx: -.03, cy: .31, side: 1.62 }, square: { cx: -.01, cy: .34, side: 1.6 }, crop: { cx: 0, cy: .49, side: 1.26 }, look: lamps(cyan, pink),
    back: street({
      haze: '#5f58b8', air: .15, blocks: [[.0, .14, .42, 1.5], [.14, .27, .58, 1.1], [.74, .84, .5, 1.1], [.84, .99, .26, 1.5]],
      tubes: [
        ...path([[.0, .84], [.0, .42], [.14, .42], [.14, .84]], violet, .5), ...path([[.84, .84], [.84, .26], [.98, .26], [.98, .84]], violet, .5),
        [.91, .26, .91, .12, violet, .4], [.04, .5, .1, .5, cyan, .3], [.04, .58, .1, .58, cyan, .3], [.88, .36, .94, .36, cyan, .3],
        [.88, .46, .94, .46, cyan, .3], [.88, .56, .94, .56, cyan, .3]
      ]
    }),
  }, {
    top: ['hoodie', { c: '#46357f', low: .5 }], hat: ['hood', { c: '#4b3a88', lining: '#2c2458', cords: violet, tips: '#a596ec' }], glasses: 'screen',
    with: ['grip', { light: violet, at: [-.545, -.26, .36], sleeve: '#3d2f70', low: .5, glove: '#3a4070', leather: { gloss: .1 }, blush: .8 }]
  }),
  // Runs the building, the scoreboard and, some nights, the player.
  operator: dressed({
    skin: '#e6b795', blush: '#c25f4a', lip: '#a3584c', blushK: .32, noseK: 1.1, lipK: .4, lidTone: '#a06a58', lidK: .35, hair: { c: '#5c5668' },
    face: {
      earSize: [1.16, -.01], w: .282, midY: .44, jaw: .126, jawR: .076, jawY: .225, chin: .06, chinH: .068, chinOut: .0, low: .07, neck: .14, cheekX: .186,
      cheekY: .392, cheek: 1.3, apple: .3, appleY: .26, noseW: .029, noseY: .288, tip: .034, noseOut: .04, bridge: .032, wing: .78, wingY: .01, fold: 1.3,
      foldX: -.008, crow: 1.5, pouch: 1.6, hood: 1.5, crease: 1, lines: 1.4, ridge: 1.35, socket: 1.3,
      shape: [[0, .94], [.15, .92], [.28, .92], [.42, 1], [.6, 1.04]], mould: lump(.05, ell([0, .425, .32], [.02, .05, .032]))
    },
    eye: {
      x: .118, y: .485, w: .075, ball: .082, up: [[-1, -.004], [-.55, .02], [0, .03], [.5, .026], [1, -.006]],
      lo: [[-1, -.004], [-.5, -.014], [0, -.018], [.5, -.017], [1, -.006]], iris: '#6b4a20', irisLow: '#c89a4c', r: .038, lash: .006, ink: '#2a1a18',
      squintL: .1
    },
    mouth: { y: .186, w: .086, x: 0, ...smile([.024, .005, -.003, -.005, -.001], [.022, .001, -.008, -.01, -.003]), lipU: .008, lipL: .012, teeth: -.3 },
    brow: {
      c: '#54506a', grey: '#a8a2b4', greyK: .5, l: [[.044, .582, .016], [.085, .612, .0235], [.145, .638, .022], [.2, .626, .013], [.232, .594, .006]],
      r: [[.044, .574, .016], [.085, .594, .0235], [.145, .612, .022], [.2, .604, .013], [.232, .58, .006]], d: .02, ribs: 5
    },
    body: { w: .64, y: -.38, d: .16, chest: .28 }, pose: { yaw: .1, roll: -.02, pitch: .035, body: -.14, tall: .97 },
    view: { cx: 0, cy: .285, side: 1.55 }, square: { cx: 0, cy: .29, side: 1.58 }, crop: { cx: 0, cy: .53, side: 1.22 }, look: lamps(violet, amber),
    back: street({
      haze: '#6a62b8', air: .14, blocks: [[.02, .14, .3, 1.5], [.16, .28, .18, 1.2], [.72, .84, .22, 1.2], [.86, .98, .36, 1.5]],
      tubes: [
        ...path([[.02, .84], [.02, .3], [.14, .3], [.14, .84]], violet, .45), ...path([[.86, .84], [.86, .36], [.98, .36], [.98, .84]], violet, .45),
        ...[0, 1, 2, 3].flatMap((i): Tube[] => [
          [.05, .4 + i * .1, .06, .4 + i * .1, i % 2 ? amber : cyan, .5], [.09, .4 + i * .1, .115, .4 + i * .1, violet, .4],
          [.89, .46 + i * .1, .9, .46 + i * .1, i % 2 ? cyan : amber, .5], [.93, .46 + i * .1, .955, .46 + i * .1, violet, .4]
        ])
      ]
    }),
  }, {
    coat: ['lounge', {
      c: '#24284e', lapel: '#2f3564', under: { shirt: '#59608c', tie: { c: '#b8953c', stripe: '#8d7230' } }, button: { ...brass, c: lin('#b98a3a') }
    }],
    hair: 'bald',
    with: [['cans', {
      one: -1, r: .118, mic: -1, high: .035, glow: cyan, out: .045, y: .42
    }], ['cue', { light: amber, a: [.62, -.95, -.5], b: [-.7, .96, -.5] }]],
    eye: 'target'
  }),
};

/** By seat, the first of the ladder first. */
export const neon = [five.vex, five.kilo, five.nova, five.glitch, five.operator];
