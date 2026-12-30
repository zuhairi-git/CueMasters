// Sculpting kernel: signed distance fields turned into smooth meshes, and swept clay (locks, lids, piping).
import type { Field, Mesh, Point, Relief, RollShape } from '../types';

/** What of the picture can be seen: what lies outside of it is made coarsely. */
export interface View { x0: number; x1: number; y0: number; y1: number }
/** What the kernel worked out while a person was made (see `tape`). */
export interface Tape { kinds: string[]; values: unknown[] }
type At = (u: number, v: number, i: number, j: number) => Point;
type Weight = (x: number, y: number, z: number) => number;

export const { abs, sin, cos, PI, max, min, sqrt, hypot, exp, floor, ceil, sign, atan2 } = Math;
export const clamp = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hump = (c: number, w: number, v: number) => { const t = abs(v - c) / w; return t >= 1 ? 0 : (1 - t * t) * (1 - t * t); };
export const unit = (v: Point): Point => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Smooth curve through points [t, v] by t. */
export const curve = (p: Point[]): (t: number) => number => {
  // from, one over the width, the two heights, the two slopes: once for every piece
  const n = p.length - 1, S = new Float64Array(n * 6);
  for (let i = 0; i < n; i++) {
    const a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(n, i + 2)], w = c[0] - b[0];
    S.set([b[0], 1 / w, b[1], c[1], (c[1] - a[1]) / (c[0] - a[0] || 1) * w, (d[1] - b[1]) / (d[0] - b[0] || 1) * w], i * 6);
  }
  const last = S.length - 6;
  return t => {
    let i = 0;
    while (i < last && t > S[i + 6]) i += 6;
    let u = (t - S[i]) * S[i + 1];
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const u2 = u * u, u3 = u2 * u;
    return S[i + 2] * (2 * u3 - 3 * u2 + 1) + S[i + 4] * (u3 - 2 * u2 + u) + S[i + 3] * (3 * u2 - 2 * u3) + S[i + 5] * (u3 - u2);
  };
};
/** How fine everything is modelled: 1 for a big picture, less on a small one or a slow phone. */
export const detail = { q: 1, net: 0, roll: 0, rows: 0, comb: 0, view: null as View | null, whole: null as Whole | null };
/** Set while somebody is made from head to foot: how low the garment in hand hangs, and what is under it, where the sleeves end, how full waist and hips are.
    Without it people end at the chest. */
export interface Whole { hem: number; under: number; cuff: number; waist: number; hips: number }
/** Fields prune themselves: round the last place asked for, a union remembers which of its parts can matter within `r` of
    it, and only looks at those until a point further off is wanted. The numbers stay the same. A net sets `r` and raises
    `id` for every block it enters. */
export const near = { r: .04, id: 0, busy: -1 };
/** What the kernel worked out while a person was made, in order. Played back, the same person in other colours needs none of it again: only the
    materials are made anew. `mode` is 0 off, 1 recording, 2 playing. */
export const tape: Tape & { mode: number; deep: number; at: number } = { mode: 0, deep: 0, at: 0, kinds: [], values: [] };
export class OtherPerson extends Error { }
function kept<T>(kind: string, make: () => T): T {
  if (!tape.mode || tape.deep) return make();
  if (tape.mode === 2) { if (tape.kinds[tape.at] !== kind) throw new OtherPerson(kind); return tape.values[tape.at++] as T; }
  tape.deep++; try { const v = make(); tape.kinds.push(kind); tape.values.push(v); return v; } finally { tape.deep--; }
}
/** How much faster than the distance a field may change. */
const LIP = 1.12;
export const rand = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---------------------------------------------------------------- fields
export const ell = (c: Point, r: Point, rot?: Point): Field => {
  const [cx, cy, cz] = c, a = 1 / r[0], b = 1 / r[1], e = 1 / r[2], lo = -min(...r), m = rot && turn(rot);
  return (x, y, z) => {
    x -= cx; y -= cy; z -= cz;
    if (m) {
      const u = x * m[0] + y * m[1] + z * m[2], v = x * m[3] + y * m[4] + z * m[5];
      z = x * m[6] + y * m[7] + z * m[8];
      x = u;
      y = v;
    }
    x *= a;
    y *= b;
    z *= e;
    const k = sqrt(x * x + y * y + z * z); x *= a; y *= b; z *= e; const q = sqrt(x * x + y * y + z * z); return q < 1e-9 ? lo : max(lo, k * (k - 1) / q);
  };
};
export const ball = (c: Point, r: number): Field => (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; return sqrt(x * x + y * y + z * z) - r; };
/** The same chain without the knots that lie on the way from one to another. */
function straight(k: Point[]) {
  const out = [k[0]]; let from = 0;
  for (let to = 2; to < k.length; to++) {
    const a = k[from], b = k[to], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = 1 / max(1e-12, dot(d, d));
    let off = 0;
    for (let i = from + 1; i < to; i++) {
      const p = k[i], u = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], t = clamp(dot(u, d) * l);
      off = max(off, hypot(u[0] - d[0] * t, u[1] - d[1] * t, u[2] - d[2] * t), abs(p[3] - a[3] - (b[3] - a[3]) * t));
    }
    if (off > 5e-4) { from = to - 1; out.push(k[from]); }
  }
  out.push(k[k.length - 1]); return out;
}
/** A smooth chain of round cones through knots [x, y, z, r]. */
export const limb = (knots: Point[], n = 5): Field => {
  const k = detail.net ? straight(smooth(knots, n)) : smooth(knots, n), S = [];
  for (let i = 0; i < k.length - 1; i++) {
    const a = k[i], b = k[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    S.push(a[0], a[1], a[2], ...d, 1 / max(1e-12, dot(d, d)), a[3], b[3] - a[3]);
  }
  // Far from all of it (further than any blend reaches) the ball round the whole limb is near enough.
  const N = S.length, F = new Float64Array(S), lo = [0, 1, 2].map(j => min(...k.map(p => p[j])));
  const hi = [0, 1, 2].map(j => max(...k.map(p => p[j]))), mx = (lo[0] + hi[0]) / 2, my = (lo[1] + hi[1]) / 2, mz = (lo[2] + hi[2]) / 2;
  const R = max(...k.map(p => hypot(p[0] - mx, p[1] - my, p[2] - mz) + p[3])), R2 = (R + .2) ** 2;
  const A = new Float64Array(N), Q = new Float64Array(N / 9 * 4); let m = 0, cx = 1e9, cy = 0, cz = 0, rr = -1, id = -1;
  const f = (x: number, y: number, z: number) => {
    const ex = x - mx, ey = y - my, ez = z - mz, e = ex * ex + ey * ey + ez * ez; if (e > R2) return sqrt(e) - R;
    const ux = x - cx, uy = y - cy, uz = z - cz; if (id !== near.id || ux * ux + uy * uy + uz * uz > rr) return again(x, y, z);
    let best = 1e9;
    for (let i = 0; i < m; i += 9) {
      const px = x - A[i], py = y - A[i + 1], pz = z - A[i + 2], dx = A[i + 3], dy = A[i + 4], dz = A[i + 5];
      let t = (px * dx + py * dy + pz * dz) * A[i + 6];
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t, q = sqrt(qx * qx + qy * qy + qz * qz) - A[i + 7] - A[i + 8] * t;
      if (q < best) best = q;
    }
    return best;
  };
  const again = (x: number, y: number, z: number) => {
    let best = 1e9, b = 0, len = 0;
    for (let i = 0, j = 0; i < N; i += 9, j += 4) {
      const px = x - F[i], py = y - F[i + 1], pz = z - F[i + 2], dx = F[i + 3], dy = F[i + 4], dz = F[i + 5];
      let t = (px * dx + py * dy + pz * dz) * F[i + 6];
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t, l = sqrt(qx * qx + qy * qy + qz * qz), q = l - F[i + 7] - F[i + 8] * t;
      Q[j] = q;
      Q[j + 1] = qx / l;
      Q[j + 2] = qy / l;
      Q[j + 3] = qz / l;
      if (q < best) { best = q; b = j; len = l; }
    }
    // The distance to a segment is convex: it never falls below its tangent, and the nearest one rises above its own by r2 / 2l at most.
    const r = near.r, bx = Q[b + 1], by = Q[b + 2], bz = Q[b + 3], bend = len > r * 1.5 ? r * r / (2 * (len - r)) : 1;
    const slant = tip(b / 4 * 9), far = best + 2 * LIP * r; id = near.id; cx = x; cy = y; cz = z; rr = r * r; m = 0;
    for (let i = 0, j = 0; i < N; i += 9, j += 4) {
      if (Q[j] > far) continue;
      const gx = Q[j + 1] - bx, gy = Q[j + 2] - by, gz = Q[j + 3] - bz;
      if (Q[j] - best > r * (sqrt(gx * gx + gy * gy + gz * gz) + slant + tip(i)) + bend) continue;
      for (let c = 0; c < 9; c++) A[m + c] = F[i + c];
      m += 9;
    }
    return best;
  };
  const tip = (i: number) => abs(F[i + 8]) * sqrt(F[i + 6]);
  /** No nearer than this, for a glance. */
  f.least = (x: number, y: number, z: number) => { x -= mx; y -= my; z -= mz; return sqrt(x * x + y * y + z * z) - R; };
  return f;
};
/** Smooth union; fs may carry their own softness as [k, f]. */
export const su = (k: number, ...fs: (Field | [number, Field])[]): Field => {
  const F = fs.map(f => Array.isArray(f) ? f[1] : f), K = fs.map(f => Array.isArray(f) ? f[0] : k), n = F.length, on = F.slice();
  const soft = K.slice(), Q = new Float64Array(n); let m = 0, cx = 1e9, cy = 0, cz = 0, rr = -1, id = -1;
  return (x, y, z) => {
    const ux = x - cx, uy = y - cy, uz = z - cz;
    if (id === near.id && ux * ux + uy * uy + uz * uz <= rr) {
      let p = on[0](x, y, z);
      for (let i = 1; i < m; i++) {
        const q = on[i](x, y, z), k = soft[i], d = p - q, h = d < 0 ? k + d : k - d;
        if (d > 0) p = q;
        if (h > 0) p -= h * h / k * .25;
      }
      return p;
    }
    id = near.id; cx = x; cy = y; cz = z; rr = near.r * near.r; const far = 2 * LIP * near.r; let p = Q[0] = F[0](x, y, z); on[0] = F[0]; m = 1;
    for (let i = 1; i < n; i++) {
      const k = K[i], g = F[i].least;
      if (g !== undefined && g(x, y, z) >= p + k + far) continue;
      const q = F[i](x, y, z), d = p - q, h = d < 0 ? k + d : k - d;
      if (d >= k + far) { on[0] = F[i]; m = 1; } else if (-d < k + far) { on[m] = F[i]; soft[m] = k; m++; }
      if (d > 0) p = q;
      if (h > 0) p -= h * h / k * .25;
    }
    return p;
  };
};
/** a less b, the edge rounded by k. */
export const cut = (a: Field, b: Field, k: number): Field => {
  let cx = 1e9, cy = 0, cz = 0, rr = -1, id = -1, way = 0;
  return (x, y, z) => {
    const ux = x - cx, uy = y - cy, uz = z - cz, known = id === near.id && ux * ux + uy * uy + uz * uz <= rr;
    if (known) {
      if (way === 1) return a(x, y, z);
      if (way === 2) return -b(x, y, z);
    }
    const p = a(x, y, z), q = -b(x, y, z), d = p - q, h = d < 0 ? k + d : k - d;
    if (!known) {
      const far = 2 * LIP * near.r;
      id = near.id;
      cx = x;
      cy = y;
      cz = z;
      rr = near.r * near.r;
      way = d >= k + far ? 1 : -d >= k + far ? 2 : 0;
    }
    return (d < 0 ? q : p) + (h > 0 ? h * h / k * .25 : 0);
  };
};
export const sym = (f: Field): Field => {
  const g = (x: number, y: number, z: number) => f(sqrt(x * x + 2e-4), y, z), { least } = f;
  if (least) g.least = (x: number, y: number, z: number) => least(sqrt(x * x + 2e-4), y, z);
  return g;
};
/** A soft furrow (or welt) along a limb: only moves the surface by `deep`. */
export const press = (f: Field, tool: Field, wide: number, deep: number): Field => {
  // One press on another is one field with a list of tools, not a field in a field.
  const base = f.pressed ? f.pressed.base : f, all = [...f.pressed ? f.pressed.all : [], { tool, wide, deep }], n = all.length;
  const T = all.map(p => p.tool), W = all.map(p => p.wide), D = all.map(p => p.deep), on = T.slice(), w = W.slice(), h = D.slice();
  let m = 0, cx = 1e9, cy = 0, cz = 0, rr = -1, id = -1;
  const g = (x: number, y: number, z: number) => {
    let d = base(x, y, z); if (d > .15 || d < -.15) return d; const ux = x - cx, uy = y - cy, uz = z - cz;
    if (id !== near.id || ux * ux + uy * uy + uz * uz > rr) {
      const r = LIP * near.r;
      id = near.id;
      cx = x;
      cy = y;
      cz = z;
      rr = near.r * near.r;
      m = 0;
      for (let i = 0; i < n; i++) {
        const { least } = T[i];
        if (least !== undefined && least(x, y, z) >= W[i] + r || T[i](x, y, z) >= W[i] + r) continue;
        if (W[i] < .045) near.busy = id;
        on[m] = T[i];
        w[m] = W[i];
        h[m] = D[i];
        m++;
      }
    }
    for (let i = 0; i < m; i++) {
      if (d > .15 || d < -.15) return d;
      const t = on[i](x, y, z) / w[i];
      if (t < 1) d += h[i] * (t <= 0 ? 1 : (1 - t * t) * (1 - t * t));
    }
    return d;
  };
  g.pressed = { base, all }; return g;
};
/** World to local rows of a turn by yaw, pitch, roll (radians). */
export function turn([p, y, r]: Point): Point {
  const a = cos(y), b = sin(y), c = cos(p), d = sin(p), e = cos(r), f = sin(r);
  return [a * e + b * d * f, c * f, -b * e + a * d * f, -a * f + b * d * e, c * e, b * f + a * d * e, b * c, -d, a * c];
}
/** Height of a field seen from the front. */
export const front = (f: Field, from = 1): Relief => {
  const z = fall(f, from);
  return (x, y) => tape.mode && !tape.deep ? kept('front', () => z(x, y)) : z(x, y);
};
const fall = (f: Field, from: number): Relief => (x, y) => {
  let z = from;
  for (let i = 0; i < 48; i++) { const d = f(x, y, z); z -= d * .92; if (d < 2e-4) return z; if (z < -1.5) return NaN; }
  return z;
};
export const slope = (f: Field, x: number, y: number, z: number, e = .004) => {
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
  return unit([a - b - c + d, -a - b + c + d, -a + b - c + d]);
};
/** The same at a place on a line; if the line has a width, that is how far round it is asked. */
export const slopeAt = (f: Field, p: Point, e: number) => slope(f, p[0], p[1], p[2], p[3] ?? e);
/** Pull a point onto a field and `off` out of it. */
export const settle = (f: Field, p: Point, off = 0) => kept('settle', () => pull(f, p, off));
const pull = (f: Field, p: Point, off: number): Point => {
  let [x, y, z] = p;
  for (let i = 0; i < 6; i++) { const n = slope(f, x, y, z), d = f(x, y, z) - off; x -= n[0] * d; y -= n[1] * d; z -= n[2] * d; }
  return [x, y, z];
};

// ---------------------------------------------------------------- meshes: { p: local points, n: normals, uv, t: triangles }
const cr = (a: number, b: number, c: number, d: number, t: number) =>
  .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - 3 * c + d - a) * t * t * t);
export function smooth(rows: Point[], n: number, closed?: boolean) {
  const m = rows.length, out = [], last = m - 1, w = rows[0].length;
  for (let i = 0; i < (closed ? m : last); i++) {
    const a = rows[i > 0 ? i - 1 : closed ? last : 0], b = rows[i], c = rows[i < last ? i + 1 : closed ? 0 : last];
    const d = rows[closed ? (i + 2) % m : i + 2 > last ? last : i + 2];
    for (let j = 0; j < n; j++) {
      const t = j / n, p = b.slice();
      for (let e = 0; e < w; e++) {
        const v = cr(a[e], b[e], c[e], d[e], t);
        p[e] = e < 3 ? v : b[e] < c[e] ? v < b[e] ? b[e] : v > c[e] ? c[e] : v : v < c[e] ? c[e] : v > b[e] ? b[e] : v;
      }
      out.push(p);
    }
  }
  if (!closed) out.push(rows[last].slice()); return out;
}
type Kinds = Float32ArrayConstructor | Int32ArrayConstructor | Uint32ArrayConstructor;
const pool: Record<string, InstanceType<Kinds>> = {};
/** The same memory again and again, for whoever is done with it before the next one asks. */
export const spare = <K extends Kinds>(name: string, Kind: K, n: number) => {
  let a = pool[name];
  if (!a || a.length < n) a = pool[name] = new Kind(n + (n >> 3));
  return a as InstanceType<K>;
};
let blocks = 0;
const CALM = .972;
/** Sparse surface nets: only blocks near the surface are looked at, large ones first; each point then slides onto the field. */
export const nets = (f: Field, box: Point, h: number) => kept('nets', () => net(f, box, h));
// What the functions of one net share stands out here, not in net: made anew for every net, they would be made fast anew for every one.
const NOTHING = new Float32Array(0), NONE = new Int32Array(0), NOWHERE: View = { x0: 0, x1: 0, y0: 0, y1: 0 };
let f: Field = () => 1, h = 1, x0 = 0, y0 = 0, z0 = 0, nx = 0, ny = 0, nz = 0, sy = 0, sz = 0, V = NOTHING, id = NONE, cap = 0, N = NOTHING;
let P = NOTHING, C = NONE, n = 0, T = new Uint32Array(0), t = 0;
let hides = false, view = NOWHERE, calms = false;
/** corners further apart than a distance can be */
let steep = 0;
let most = 0, wary = 0, graze = 0;
/** wide cells whose own corners see no surface */
let quiet: number[] = [];
/** A place outside the picture. */
const unseen = (x: number, y: number, r: number) => x + r < view.x0 || x - r > view.x1 || y + r < view.y0 || y - r > view.y1;
/** A block where the surface hardly turns and carries no fold does with cells twice as wide. */
function calm(i: number, j: number, k: number) {
  if (near.busy === near.id) return false; let x = 0, y = 0, z = 0, any = false;
  for (let c = k; c <= k + 4; c += 2) for (let b = j; b <= j + 4; b += 2) for (let a = i, o = a + b * sy + c * sz; a <= i + 4; a += 2, o += 2) if (V[o] === 9)
    V[o] = f(x0 + a * h, y0 + b * h, z0 + c * h);
  if (near.busy === near.id) return false;
  for (let c = k; c < k + 4; c += 2) for (let b = j; b < j + 4; b += 2) for (let a = i, o = a + b * sy + c * sz; a < i + 4; a += 2, o += 2) {
    const v0 = V[o], v1 = V[o + 2], v2 = V[o + 2 * sy], v3 = V[o + 2 + 2 * sy], v4 = V[o + 2 * sz], v5 = V[o + 2 + 2 * sz];
    const v6 = V[o + 2 * sy + 2 * sz], v7 = V[o + 2 + 2 * sy + 2 * sz], g = v0 < 0;
    if (v1 < 0 === g && v2 < 0 === g && v3 < 0 === g && v4 < 0 === g && v5 < 0 === g && v6 < 0 === g && v7 < 0 === g) {
      // only just missed: a finer look would find something
      if (min(abs(v0), abs(v1), abs(v2), abs(v3), abs(v4), abs(v5), abs(v6), abs(v7)) < graze) return false;
      continue;
    }
    let gx = v1 - v0 + v3 - v2 + v5 - v4 + v7 - v6, gy = v2 - v0 + v3 - v1 + v6 - v4 + v7 - v5, gz = v4 - v0 + v5 - v1 + v6 - v2 + v7 - v3;
    const l = 1 / (sqrt(gx * gx + gy * gy + gz * gz) || 1); gx *= l; gy *= l; gz *= l;
    if (!any) {
      any = true;
      x = gx;
      y = gy;
      z = gz;
    } else if (x * gx + y * gy + z * gz < CALM) return false;
  }
  return true;
}
function grow() {
  cap *= 2;
  const p = new Float32Array(cap * 3), r = new Int32Array(cap), m = new Float32Array(cap * 3);
  p.set(P);
  r.set(C);
  m.set(N);
  P = p;
  C = r;
  N = m;
}
function visit(i: number, j: number, k: number, B: number) {
  const H = B / 2; near.r = (H * 1.7321 + .6) * h; near.id = ++blocks; const mid = f(x0 + (i + H) * h, y0 + (j + H) * h, z0 + (k + H) * h);
  if (abs(mid) > B * h * .87 * 1.25 + (wary - 1.4) * h) return;
  if (B === 4 && hides && i + 4 < nx && j + 4 < ny && k + 4 < nz && unseen(x0 + (i + H) * h, y0 + (j + H) * h, H * h)) {
    cells(i, j, k, i + 4, j + 4, k + 4, 2);
    return;
  }
  if (B === 4 && calms && i + 4 < nx && j + 4 < ny && k + 4 < nz && calm(i, j, k)) { cells(i, j, k, i + 4, j + 4, k + 4, 2); return; }
  if (B > 4) {
    for (let c = 0; c < 2; c++) for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) if (i + a * H < nx - 1 && j + b * H < ny - 1 && k + c * H < nz - 1)
      visit(i + a * H, j + b * H, k + c * H, H);
    return;
  }
  // still inside the same neighbourhood, so that these glances are cheap
  for (let c = k; c < k + 4 && c < nz - 1; c += 2)
    for (let b = j; b < j + 4 && b < ny - 1; b += 2)
      for (let a = i; a < i + 4 && a < nx - 1; a += 2) if (abs(f(x0 + (a + 1) * h, y0 + (b + 1) * h, z0 + (c + 1) * h)) <= wary * h)
        cells(a, b, c, min(nx - 1, a + 2), min(ny - 1, b + 2), min(nz - 1, c + 2), 1);
}
function cells(i: number, j: number, k: number, I: number, J: number, K: number, s: number) {
  const s1 = s, s2 = s * sy, s3 = s * sz;
  for (let c = k; c <= K; c += s) for (let b = j; b <= J; b += s) for (let a = i, o = a + b * sy + c * sz; a <= I; a += s, o += s) if (V[o] === 9)
    V[o] = f(x0 + a * h, y0 + b * h, z0 + c * h);
  for (let c = k; c < K; c += s) for (let b = j; b < J; b += s) for (let a = i, o = a + b * sy + c * sz; a < I; a += s, o += s) {
    const v0 = V[o], v1 = V[o + s1], v2 = V[o + s2], v3 = V[o + s1 + s2], v4 = V[o + s3], v5 = V[o + s1 + s3], v6 = V[o + s2 + s3];
    const v7 = V[o + s1 + s2 + s3];
    const g = (v0 < 0 ? 1
      : 0) + (v1 < 0 ? 1 : 0) + (v2 < 0 ? 1 : 0) + (v3 < 0 ? 1 : 0) + (v4 < 0 ? 1 : 0) + (v5 < 0 ? 1 : 0) + (v6 < 0 ? 1 : 0) + (v7 < 0 ? 1 : 0);
    if (g === 0 || g === 8) {
      if (s === 2 && min(abs(v0), abs(v3), abs(v5), abs(v6)) < 3 * h) quiet.push(o);
      continue;
    }
    let X = 0, Y = 0, Z = 0, m = 0;
    if (v0 < 0 !== v1 < 0) {
      X += v0 / (v0 - v1);
      m++;
    }
    if (v2 < 0 !== v3 < 0) {
      X += v2 / (v2 - v3);
      Y++;
      m++;
    }
    if (v4 < 0 !== v5 < 0) { X += v4 / (v4 - v5); Z++; m++; } if (v6 < 0 !== v7 < 0) { X += v6 / (v6 - v7); Y++; Z++; m++; }
    if (v0 < 0 !== v2 < 0) {
      Y += v0 / (v0 - v2);
      m++;
    }
    if (v1 < 0 !== v3 < 0) {
      Y += v1 / (v1 - v3);
      X++;
      m++;
    }
    if (v4 < 0 !== v6 < 0) { Y += v4 / (v4 - v6); Z++; m++; } if (v5 < 0 !== v7 < 0) { Y += v5 / (v5 - v7); X++; Z++; m++; }
    if (v0 < 0 !== v4 < 0) {
      Z += v0 / (v0 - v4);
      m++;
    }
    if (v1 < 0 !== v5 < 0) {
      Z += v1 / (v1 - v5);
      X++;
      m++;
    }
    if (v2 < 0 !== v6 < 0) { Z += v2 / (v2 - v6); Y++; m++; } if (v3 < 0 !== v7 < 0) { Z += v3 / (v3 - v7); X++; Y++; m++; }
    if (abs(v7 - v0) > most * s || abs(v6 - v1) > most * s || abs(v5 - v2) > most * s || abs(v4 - v3) > most * s) steep++;
    const x = x0 + (a + X / m * s) * h, y = y0 + (b + Y / m * s) * h, z = z0 + (c + Z / m * s) * h, U = X / m, W = Y / m, R = Z / m;
    // which way is out: from the corners at hand
    let gx = ((v1 - v0) * (1 - W) + (v3 - v2) * W) * (1 - R) + ((v5 - v4) * (1 - W) + (v7 - v6) * W) * R;
    let gy = ((v2 - v0) * (1 - U) + (v3 - v1) * U) * (1 - R) + ((v6 - v4) * (1 - U) + (v7 - v5) * U) * R;
    let gz = ((v4 - v0) * (1 - U) + (v5 - v1) * U) * (1 - W) + ((v6 - v2) * (1 - U) + (v7 - v3) * U) * W;
    {
      const l = sqrt(gx * gx + gy * gy + gz * gz) || 1;
      gx /= l;
      gy /= l;
      gz /= l;
    }
    const d = clamp(f(x, y, z), -h * .4 * s, h * .4 * s);
    if (n === cap) grow();
    const q = n * 3; P[q] = x - gx * d; P[q + 1] = y - gy * d; P[q + 2] = z - gz * d;
    // Where the surface has something to show, its normal is asked of the field; elsewhere the finished net will do.
    if (s === 1 && gz > -.2) {
      const X = P[q], Y = P[q + 1], Z = P[q + 2], e = h * .5, a = f(X + e, Y - e, Z - e), b = f(X - e, Y - e, Z + e);
      const c = f(X - e, Y + e, Z - e), d = f(X + e, Y + e, Z + e);
      let i = a - b - c + d, j = -a - b + c + d, k = -a + b - c + d;
      const l = sqrt(i * i + j * j + k * k) || 1; N[q] = i / l; N[q + 1] = j / l; N[q + 2] = k / l;
    }
    if (s === 1) id[o] = n; else {
      id[o] = id[o + 1] = id[o + sy] = id[o + 1 + sy] = id[o + sz] = id[o + 1 + sz] = id[o + sy + sz] = id[o + 1 + sy + sz] = n;
    }
    C[n++] = s === 1 ? o : -o - 1;
  }
}
function quad(q: number, i: number, along: number, u: number, v: number, from: number, to: number) {
  const s = from < 0; if (to < 0 === s) return; const a = id[i - u], b = id[i - u - v], c = id[i - v]; if (!(a >= 0 && b >= 0 && c >= 0)) return;
  if (q !== a && a !== b && q !== b) {
    T[t] = q;
    T[t + 1] = s ? a : b;
    T[t + 2] = s ? b : a;
    t += 3;
  }
  if (q !== b && b !== c && q !== c) { T[t] = q; T[t + 1] = s ? b : c; T[t + 2] = s ? c : b; t += 3; }
}
function net(field: Field, [ax, ay, az, x1, y1, z1]: Point, step: number): Mesh {
  /** Ears, hands and other small things need the finer step, and cost little. */
  const span = max(x1 - ax, y1 - ay, z1 - az), old = near.r; step /= !detail.net ? detail.q : span < .3 ? max(detail.q, .8) : span < .6 ? detail.q : detail.net;
  f = field;
  h = step;
  x0 = ax;
  y0 = ay;
  z0 = az;
  nx = ceil((x1 - x0) / h) + 1;
  ny = ceil((y1 - y0) / h) + 1;
  nz = ceil((z1 - z0) / h) + 1;
  const all = nx * ny * nz; sy = nx; sz = nx * ny; V = spare('V', Float32Array, all).fill(9, 0, all); id = spare('id', Int32Array, all).fill(-1, 0, all);
  cap = 8192;
  N = new Float32Array(cap * 3);
  P = new Float32Array(cap * 3);
  C = new Int32Array(cap);
  n = 0;
  view = detail.view ?? NOWHERE;
  hides = !!detail.view && h > .007 && x1 - x0 > .6; calms = detail.net > 0 && span >= .6; most = 2.6 * h; steep = 0; wary = 2.4; graze = .15 * h; quiet = [];
  // A field that changes much faster than the distance hides surface from a glance: such a one is gone over again, warily.
  const all16 = () => {
    for (let k = 0; k < nz - 1; k += 16) for (let j = 0; j < ny - 1; j += 16) for (let i = 0; i < nx - 1; i += 16) {
      visit(i, j, k, 16);
      if (steep > 24 && wary < 4) return;
    }
  };
  all16(); if (steep > 24) { wary = 4.5; n = 0; quiet.length = 0; V.fill(9, 0, all); id.fill(-1, 0, all); N.fill(0); all16(); }
  // A finer neighbour may have found some on the side they share: then they need a point too, or there would be a hole.
  for (const o of quiet) {
    let X = 0, Y = 0, Z = 0, m = 0;
    for (let c = 0; c < 3; c++) for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) {
      const i = o + a + b * sy + c * sz, v = V[i]; if (v === 9) continue;
      if (a < 2) {
        const w = V[i + 1];
        if (w !== 9 && w < 0 !== v < 0) { X += a + v / (v - w); Y += b; Z += c; m++; }
      }
      if (b < 2) {
        const w = V[i + sy];
        if (w !== 9 && w < 0 !== v < 0) { X += a; Y += b + v / (v - w); Z += c; m++; }
      }
      if (c < 2) { const w = V[i + sz]; if (w !== 9 && w < 0 !== v < 0) { X += a; Y += b; Z += c + v / (v - w); m++; } }
    }
    if (!m) continue;
    if (n === cap) grow();
    const q = n * 3;
    P[q] = x0 + (o % sy + X / m) * h;
    P[q + 1] = y0 + (floor(o % sz / sy) + Y / m) * h;
    P[q + 2] = z0 + (floor(o / sz) + Z / m) * h;
    id[o] = id[o + 1] = id[o + sy] = id[o + 1 + sy] = id[o + sz] = id[o + 1 + sz] = id[o + sy + sz] = id[o + 1 + sy + sz] = n; C[n++] = -o - 1;
  }
  near.r = old; near.id = ++blocks;
  T = spare('T', Uint32Array, n * 36); t = 0;
  for (let q = 0; q < n; q++) {
    const far = C[q] < 0, o = far ? -C[q] - 1 : C[q];
    for (let e = 0; e < 3; e++) {
      const along = e === 0 ? 1 : e === 1 ? sy : sz, u = e === 0 ? sy : e === 1 ? sz : 1, v = e === 0 ? sz : e === 1 ? 1 : sy;
      if (!far) { quad(q, o, along, u, v, V[o], V[o + along]); continue; }
      // Where finer cells touch a wide one, its edge is two edges, and there are more of them in the middle of its sides.
      if (V[o + along] === 9) quad(q, o, along, u, v, V[o], V[o + 2 * along]); else {
        quad(q, o, along, u, v, V[o], V[o + along]);
        quad(q, o + along, along, u, v, V[o + along], V[o + 2 * along]);
      }
      for (let g = 0; g < 4; g++) {
        const i = o + (g & 1 ? along : 0) + (g & 2 ? u : v);
        if (V[i] !== 9 && V[i + along] !== 9) quad(q, i, along, u, v, V[i], V[i + along]);
      }
    }
  }
  P = P.slice(0, n * 3);
  {
    const M = new Float32Array(n * 3);
    round(P, M, T, t);
    for (let i = 0; i < n * 3; i += 3) if (N[i] || N[i + 1] || N[i + 2]) { M[i] = N[i]; M[i + 1] = N[i + 1]; M[i + 2] = N[i + 2]; }
    N = M;
  }
  const made = { p: P, n: N, uv: null, t: T.slice(0, t) };
  f = () => 1; P = N = NOTHING; C = NONE;
  return made;
}
const grids = new Map<string, { uv: Float32Array; t: Uint32Array }>();
/** Triangles and uv of a grid: every sheet of the same size shares them. */
function grid(nu: number, nv: number, flip?: boolean) {
  const key = nu + '/' + nv + (flip ? 'f' : ''); let g = grids.get(key); if (g) return g;
  const w = nu + 1, uv = new Float32Array(w * (nv + 1) * 2), T = new Uint32Array(nu * nv * 6); let q = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const o = j * w + i; uv[o * 2] = i / nu; uv[o * 2 + 1] = j / nv; }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    T[q] = a;
    T[q + 1] = flip ? c : b;
    T[q + 2] = flip ? b : c;
    T[q + 3] = b;
    T[q + 4] = flip ? c : d;
    T[q + 5] = flip ? d : c;
    q += 6;
  }
  if (grids.size > 60) grids.clear(); grids.set(key, g = { uv, t: T }); return g;
}
/** The same mesh with its points elsewhere: its normals turn by as much as the triangles do. */
export const shaped = (m: Mesh, p: Float32Array): Mesh => {
  const n = new Float32Array(p.length), was = new Float32Array(p.length);
  round(p, n, m.t, m.t.length);
  round(m.p, was, m.t, m.t.length);
  for (let i = 0; i < n.length; i++) n[i] += m.n[i] - was[i];
  even(n);
  return { ...m, p, n };
};
/** Normals from the triangles round every point. */
const sum = (P: Float32Array, N: Float32Array, T: Uint32Array, n: number) => {
  for (let i = 0; i < n; i += 3) {
    const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3, px = P[a], py = P[a + 1], pz = P[a + 2], ux = P[b] - px, uy = P[b + 1] - py;
    const uz = P[b + 2] - pz, vx = P[c] - px, vy = P[c + 1] - py, vz = P[c + 2] - pz, x = uy * vz - uz * vy, y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
  }
};
const even = (N: Float32Array) => {
  for (let i = 0; i < N.length; i += 3) {
    const x = N[i], y = N[i + 1], z = N[i + 2], l = sqrt(x * x + y * y + z * z) || 1;
    N[i] = x / l;
    N[i + 1] = y / l;
    N[i + 2] = z / l;
  }
};
const round = (P: Float32Array, N: Float32Array, T: Uint32Array, n: number) => { sum(P, N, T, n); even(N); };
function surface(nu: number, nv: number, P: Float32Array, ring?: boolean, flip?: boolean): Mesh {
  const { uv, t: T } = grid(nu, nv, flip), w = nu + 1, N = new Float32Array(P.length);
  sum(P, N, T, T.length);
  if (ring) for (let j = 0; j <= nv; j++) { const a = j * w * 3, b = a + nu * 3; for (let k = 0; k < 3; k++) N[a + k] = N[b + k] = N[a + k] + N[b + k]; }
  even(N);
  return { p: P, n: N, uv, t: T };
}
/** A grid of points: at(u, v) for u, v in 0..1; `ring` closes it in u. Normals come from the grid itself. */
export const sheet = (nu: number, nv: number, at: At, ring?: boolean, flip?: boolean) => kept('sheet' + nu + '/' + nv, () => cover(nu, nv, at, ring, flip));
function cover(nu: number, nv: number, at: At, ring?: boolean, flip?: boolean) {
  const w = nu + 1, P = new Float32Array(w * (nv + 1) * 3); let o = 0;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, o += 3) {
    const p = at(ring && i === nu ? 0 : i / nu, j / nv, i, j);
    P[o] = p[0];
    P[o + 1] = p[1];
    P[o + 2] = p[2];
  }
  return surface(nu, nv, P, ring, flip);
}
/** Round a roll: twice as many points on the side that is seen. */
export const ringAt = (u: number) => u * 2 * PI + .55 * cos(u * 2 * PI);
/** A roll of clay through knots [x, y, z, half width, half thickness]. `out(p)` is the way its face looks. Combed with `ribs` shallow grooves. */
export const roll = (knots: Point[], o?: RollShape) => kept('roll' + knots.length, () => rolled(knots, o));
function rolled(knots: Point[], {
  out = () => [0, 0, 1], n = 6, round = 16, ribs = 0, deep = .05, blunt = .5, blunt0 = blunt, square = 2, twist = 0, closed
}: RollShape = {}) {
  /** Comb lines drawn by the light, not by points. */
  const drawn = ribs > 0 && detail.comb > 0, lod = drawn ? detail.comb : detail.roll || detail.q;
  n = max(closed ? 2 : 1, floor(n * (detail.rows || lod) + .5)); round = max(8, floor(round * lod + .5));
  const k = smooth(knots, n, closed), m = k.length, len = [0];
  for (let i = 1; i < m; i++) len.push(len[i - 1] + hypot(k[i][0] - k[i - 1][0], k[i][1] - k[i - 1][1], k[i][2] - k[i - 1][2]));
  const rows = k.map((p, i) => {
    const a = k[closed ? (i - 1 + m) % m : max(0, i - 1)], b = k[closed ? (i + 1) % m : min(m - 1, i + 1)];
    const T = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), o = out(p, i / (m - 1)), q = dot(o, T);
    const O = unit([o[0] - T[0] * q, o[1] - T[1] * q, o[2] - T[2] * q]); return [p, O, cross(O, T)];
  });
  const ends = closed ? 0 : 5, V = closed ? m : m - 1 + ends * 2;
  // The two ends are rounded: extra rows closing over `blunt` times the thickness.
  const P = new Float32Array((round + 1) * (V + 1) * 3), A = new Float64Array(round), CA = new Float64Array(round);
  const SA = new Float64Array(round), SQ = new Float64Array(round); for (let i = 0; i < round; i++) A[i] = ringAt(i / round);
  const C0 = new Float64Array(V * 3 + 3);
  const lay = (turn: number) => {
    for (let i = 0; i < round; i++) {
      const a = A[i] + turn, ca = CA[i] = cos(a), sa = SA[i] = sin(a);
      SQ[i] = square === 2 ? 1 : 1 / (abs(ca) ** square + abs(sa) ** square) ** (1 / square);
    }
  };
  lay(0);
  for (let j = 0, o = 0; j <= V; j++) {
    const v = j / V, c = closed ? 1 : j < ends ? j / ends : j > V - ends ? (V - j) / ends : 1;
    const [p, O, S] = closed ? rows[j % m] : rows[clamp(j - ends, 0, m - 1)], e = c < 1 ? sin(c * PI / 2) : 1;
    let x = p[0], y = p[1], z = p[2]; if (twist) lay(twist * v);
    if (c < 1) {
      const d = sin((1 - c) * PI / 2) * (j < ends ? -blunt0 : blunt) * (p[4] ?? p[3]);
      x -= (O[1] * S[2] - O[2] * S[1]) * d;
      y -= (O[2] * S[0] - O[0] * S[2]) * d;
      z -= (O[0] * S[1] - O[1] * S[0]) * d;
    }
    C0[j * 3] = x;
    C0[j * 3 + 1] = y; C0[j * 3 + 2] = z; const W = p[3] * e, D = (p[4] ?? p[3]) * e, sx = S[0], sy = S[1], sz = S[2], ox = O[0], oy = O[1], oz = O[2];
    for (let i = 0; i <= round; i++, o += 3) {
      const q = i === round ? 0 : i;
      const g = ribs && !drawn ? SQ[q] * (1 - deep * (.5 + .5 * cos(ribs * (A[q] + twist * v) + 3 * v))) : SQ[q];
      const w = W * g * CA[q], d = D * g * SA[q]; P[o] = x + sx * w + ox * d; P[o + 1] = y + sy * w + oy * d; P[o + 2] = z + sz * w + oz * d;
    }
  }
  const mesh = surface(round, V, P, true, false); mesh.ribs = ribs; mesh.twist = twist; mesh.closed = mesh.t;
  if (drawn) {
    // the points lie in the grooves; the normals are those of the roll without them
    for (let j = 0, o = 0; j <= V; j++) {
      const v = j / V, X = C0[j * 3], Y = C0[j * 3 + 1], Z = C0[j * 3 + 2];
      for (let i = 0; i <= round; i++, o += 3) {
        const g = 1 - deep * (.5 + .5 * cos(ribs * (A[i === round ? 0 : i] + twist * v) + 3 * v));
        P[o] = X + (P[o] - X) * g;
        P[o + 1] = Y + (P[o + 1] - Y) * g;
        P[o + 2] = Z + (P[o + 2] - Z) * g;
      }
    }
    const wide = new Float32Array(V + 2);
    for (let j = 0; j <= V; j++) {
      const p = (closed ? rows[j % m] : rows[clamp(j - ends, 0, m - 1)])[0];
      wide[j] = p[3] / (p[4] ?? p[3]);
    }
    wide[V + 1] = wide[V]; mesh.comb = { deep, wide, rows: V };
  }
  return mesh;
}
export const orb = (c: Point, r: Point, nu = 40, nv = 24) => sheet(nu, nv, (u, v) => {
  const a = u * 2 * PI, b = v * PI;
  return [c[0] + r[0] * sin(b) * cos(a), c[1] - r[1] * cos(b), c[2] + r[2] * -sin(b) * sin(a)];
}, true, false);
export const bake = (m: Mesh, f: (x: number, y: number, z: number) => Point) => kept('bake', () => baked(m, f));
const baked = (m: Mesh, f: (x: number, y: number, z: number) => Point) => {
  for (let i = 0; i < m.p.length; i += 3) { const q = f(m.p[i], m.p[i + 1], m.p[i + 2]); m.p.set(q, i); }
  return m;
};
export const lin = (hex: string): Point => {
  const h = parseInt(hex.slice(1), 16);
  return [h >> 16, h >> 8 & 255, h & 255].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
};

function rub(P: Float32Array, W: Float32Array, T: Uint32Array, S: Float32Array, l: number, n: number, far: number) {
  S.fill(0, 0, n * 4);
  lean(P, T, S, l);
  yielded(P, W, S, n, far);
}
function lean(P: Float32Array, T: Uint32Array, S: Float32Array, l: number) {
  for (let i = 0; i < l; i += 3) {
    const a = T[i], b = T[i + 1], c = T[i + 2], A = a * 4, B = b * 4, C = c * 4, a3 = a * 3, b3 = b * 3, c3 = c * 3;
    S[A] += P[b3];
    S[A + 1] += P[b3 + 1];
    S[A + 2] += P[b3 + 2];
    S[A + 3]++;
    S[B] += P[c3];
    S[B + 1] += P[c3 + 1];
    S[B + 2] += P[c3 + 2];
    S[B + 3]++;
    S[C] += P[a3];
    S[C + 1] += P[a3 + 1];
    S[C + 2] += P[a3 + 2];
    S[C + 3]++;
  }
}
function yielded(P: Float32Array, W: Float32Array, S: Float32Array, n: number, far: number) {
  for (let i = 0, o = 0, q = 0; i < n; i++, o += 3, q += 4) {
    const s = S[q + 3];
    if (W[i] && s) {
      const w = W[i] * far;
      P[o] += (S[q] / s - P[o]) * w;
      P[o + 1] += (S[q + 1] / s - P[o + 1]) * w;
      P[o + 2] += (S[q + 2] / s - P[o + 2]) * w;
    }
  }
}
/** Smooth a mesh where `where` says so (0..1), as a thumb does with clay; its normals are worked out anew there. */
export const relax = (m: Mesh, times: number, where: Weight) => kept('relax', () => stroked(m, times, where));
function stroked(m: Mesh, times: number, where: Weight) {
  const n = m.p.length / 3, P = m.p, W = new Float32Array(n), t = m.t, T = spare('T', Uint32Array, t.length), S = spare('S', Float32Array, n * 4); let l = 0;
  for (let i = 0; i < n; i++) W[i] = where(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  for (let i = 0; i < t.length; i += 3) if (W[t[i]] || W[t[i + 1]] || W[t[i + 2]]) {
    T[l] = t[i];
    T[l + 1] = t[i + 1];
    T[l + 2] = t[i + 2];
    l += 3;
  }
  // fewer rounds that go further, for a coarse net
  const far = detail.net ? .95 : .6; if (detail.net) times = Math.ceil(times * .63);
  while (times--) rub(P, W, T, S, l, n, far);
  S.fill(0, 0, n * 4);
  for (let i = 0; i < l; i += 3) {
    const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx; for (let k = 0; k < 3; k++) { const o = T[i + k] * 4; S[o] += x; S[o + 1] += y; S[o + 2] += z; }
  }
  for (let i = 0; i < n; i++) if (W[i]) {
    const a = unit([S[i * 4], S[i * 4 + 1], S[i * 4 + 2]]), k = min(1, W[i] * 3), b = unit([0, 1, 2].map(j => mix(m.n[i * 3 + j], a[j], k)));
    m.n.set(b, i * 3);
  }
  if (detail.net) {
    rub(m.n, W, T, S, l, n, .7);
    rub(m.n, W, T, S, l, n, .7);
    for (let i = 0; i < n; i++) if (W[i]) m.n.set(unit([m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2]]), i * 3);
  }
  return m;
}
