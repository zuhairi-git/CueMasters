// The studio: a software renderer for soft clay. Light from everywhere is worked out per vertex through many small depth maps, the lamp per pixel.
import type { Picture } from '../contract';
import type { Backdrop, DepthMap, Hole, Item, Items, Look, Maps, Material, Occluder, Paint, Point, Sample } from '../types';
import { abs, sin, cos, max, min, sqrt, floor, ceil, step, unit, cross, dot, spare, ringAt } from './clay';

/** How finely the light is worked out; see `presets` in portrait.ts. */
export interface Light {
  dirs?: number; size?: number; open?: boolean; cell?: number; far?: number; grain?: number; rounds?: number;
  shadow?: number; lamps?: number; rim?: number; soft?: number;
}
/** What is drawn: a frame of `width` by `height` round (cx, cy), `scale` pixels to a unit, or only a `region` of it. */
export interface Shot extends Light {
  width: number; height: number; scale: number; cx?: number; cy?: number; ss?: number; plain?: number; region?: Point;
  back?: Backdrop; only?: (it: Item) => unknown;
  /** Leaves away what belongs to the head and lies there; what is no skin fades out from one height to another. */
  trim?: (x: number, y: number, z: number, mat: Material) => unknown; fade?: Point;
}
/** The lamps and the camera, as every sample needs them. */
interface Stage { maps: DepthMap[]; rims: Maps['rims']; soft: number; K: Point; k0: number; k1: number; k2: number; cx: number; cy: number; far: number }
interface Plain {
  it: Item; P: Float32Array; N: Float32Array; p: Float32Array; uv: Float32Array | null; amb: Float32Array; ao: Float32Array; V: Float32Array; T: Uint32Array;
  paint: Paint | null; c0: number; c1: number; c2: number; gloss: number; power: number; skin: number; bare: number;
  comb: number; ribs: number; twist: number; wide: Float32Array | null; rows: number;
  deep: number; sheen: number; rim: number; both: boolean; fades: boolean;
}

const WORLD = [0, .2, 0], REACH = 1.7;
/** What of an item stands in the way of light: without its holes, and not finer than `cell`. The coarse one is made from the fine one. */
function occluder(it: Item, cell: number, fine = 0): Occluder {
  if (!it.occ || it.occ.P0 !== it.P) it.occ = { P0: it.P, at: new Map() }; const { at } = it.occ; let o = at.get(cell); if (o) return o;
  if (fine && fine < cell) o = merge(occluder(it, fine), cell); else {
    const { hole } = it.mat;
    // of what is closed the far side can be left out
    o = merge({ P: it.P, t: hole ? pierced(it.t, it.p, hole) : it.t, closed: !hole && it.closed === it.t }, cell);
  }
  at.set(cell, o); return o;
}
// Every long loop below is a function of its own, given plain arrays: only then does an engine's JIT keep what it made of it.
const pierced = (t: Uint32Array, p: Float32Array, hole: Hole) => {
  const own = spare('occT', Uint32Array, t.length);
  return own.slice(0, pierce(t, p, hole, own));
};
function pierce(t: Uint32Array, p: Float32Array, hole: Hole, own: Uint32Array) {
  let n = 0;
  for (let q = 0; q < t.length; q += 3) {
    const a = t[q] * 3, b = t[q + 1] * 3, c = t[q + 2] * 3;
    if (hole((p[a] + p[b] + p[c]) / 3, (p[a + 1] + p[b + 1] + p[c + 1]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3)) continue;
    own[n] = t[q];
    own[n + 1] = t[q + 1];
    own[n + 2] = t[q + 2];
    n += 3;
  }
  return n;
}
function lowest(P: Float32Array, i: number) { let v = 1e9; for (; i < P.length; i += 3) { const x = P[i]; if (x < v) v = x; } return v; }
function highest(P: Float32Array, i: number) { let v = -1e9; for (; i < P.length; i += 3) { const x = P[i]; if (x > v) v = x; } return v; }
function gather(
  P: Float32Array, count: number, x0: number, y0: number, z0: number, k: number, nx: number, ny: number, at: Int32Array, to: Int32Array, sum: Float32Array
) {
  let m = 0;
  for (let i = 0, o = 0; i < count; i++, o += 3) {
    const c = floor((P[o] - x0) * k) + nx * (floor((P[o + 1] - y0) * k) + ny * floor((P[o + 2] - z0) * k));
    let j = at[c];
    if (j < 0) { j = at[c] = m; m++; }
    to[i] = j;
    j *= 4;
    sum[j] += P[o];
    sum[j + 1] += P[o + 1];
    sum[j + 2] += P[o + 2];
    sum[j + 3]++;
  }
  return m;
}
function middles(sum: Float32Array, R: Float32Array, m: number) {
  for (let i = 0, o = 0, q = 0; i < m; i++, o += 3, q += 4) {
    const w = 1 / sum[q + 3];
    R[o] = sum[q] * w;
    R[o + 1] = sum[q + 1] * w;
    R[o + 2] = sum[q + 2] * w;
  }
}
function rewire(T: Uint32Array, to: Int32Array, own: Uint32Array) {
  let n = 0;
  for (let q = 0; q < T.length; q += 3) {
    const a = to[T[q]], b = to[T[q + 1]], c = to[T[q + 2]];
    if (a === b || b === c || a === c) continue;
    own[n] = a;
    own[n + 1] = b;
    own[n + 2] = c;
    n += 3;
  }
  return n;
}
/** Points that share a cell become one. */
function merge(o: Occluder, cell: number): Occluder {
  const { P, t: T, closed } = o, count = P.length / 3; if (!cell || count < 150) return o;
  const k = 1 / cell, x0 = lowest(P, 0), y0 = lowest(P, 1), z0 = lowest(P, 2), nx = floor((highest(P, 0) - x0) * k) + 1;
  const ny = floor((highest(P, 1) - y0) * k) + 1, nz = floor((highest(P, 2) - z0) * k) + 1, all = nx * ny * nz;
  const at = spare('occ', Int32Array, all).fill(-1, 0, all), to = spare('occI', Int32Array, count);
  const sum = spare('occS', Float32Array, count * 4).fill(0, 0, count * 4);
  const m = gather(P, count, x0, y0, z0, k, nx, ny, at, to, sum), R = new Float32Array(m * 3), own = spare('occT2', Uint32Array, T.length);
  middles(sum, R, m); return { P: R, t: own.slice(0, rewire(T, to, own)), closed };
}
/** Triangles into a depth map. Small functions, called often, are fast sooner than one long loop: every worker begins cold. */
function stamp(Z: Float32Array, size: number, B: Float32Array, T: Uint32Array, closed: boolean) {
  const last = size - 1;
  for (let q = 0; q < T.length; q += 3) {
    const a = T[q] * 3, b = T[q + 1] * 3, e = T[q + 2] * 3, ax = B[a], ay = B[a + 1], bx = B[b], by = B[b + 1], cx = B[e], cy = B[e + 1];
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (closed ? area < 1e-9 : area < 1e-9 && area > -1e-9) continue;
    let x0 = ax < bx ? ax : bx, x1 = ax > bx ? ax : bx, y0 = ay < by ? ay : by, y1 = ay > by ? ay : by;
    if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy;
    x0 = ceil(x0 - .5);
    x1 = floor(x1 - .5);
    y0 = ceil(y0 - .5);
    y1 = floor(y1 - .5); if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 > last) x1 = last; if (y1 > last) y1 = last; if (x0 > x1 || y0 > y1) continue;
    const ia = 1 / area, az = B[a + 2], bz = B[b + 2], cz = B[e + 2], ux = (by - cy) * ia, uy = (cx - bx) * ia, vx = (cy - ay) * ia, vy = (ax - cx) * ia;
    for (let y = y0; y <= y1; y++) {
      const px = x0 + .5 - cx, py = y + .5 - cy;
      let u = px * ux + py * uy, v = px * vx + py * vy;
      for (let x = x0, k = y * size + x0; x <= x1; x++, k++, u += ux, v += vx) {
        const w = 1 - u - v;
        if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
        const z = u * az + v * bz + w * cz;
        if (z > Z[k]) Z[k] = z;
      }
    }
  }
}
function along(
  P: Float32Array, B: Float32Array, X0: number, X1: number, X2: number, Y0: number, Y1: number, Y2: number, d0: number, d1: number, d2: number, ox: number,
  oy: number
) {
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2];
    B[i] = x * X0 + y * X1 + z * X2 + ox;
    B[i + 1] = x * Y0 + y * Y1 + z * Y2 + oy;
    B[i + 2] = x * d0 + y * d1 + z * d2;
  }
}
/** Depth of every item seen along -d (towards the scene), on a square of half size R round c. */
function depth(items: Item[], d: Point, size: number, cell: number, Z = new Float32Array(size * size), fine = 0): DepthMap {
  Z.fill(-1e9); const X = unit(abs(d[1]) > .9 ? cross([0, 0, 1], d) : cross([0, 1, 0], d)), Y = cross(d, X), s = size / (2 * REACH);
  const ox = size / 2 - dot(X, WORLD) * s, oy = size / 2 - dot(Y, WORLD) * s;
  const X0 = X[0] * s, X1 = X[1] * s, X2 = X[2] * s, Y0 = Y[0] * s, Y1 = Y[1] * s, Y2 = Y[2] * s, d0 = d[0], d1 = d[1], d2 = d[2];
  for (const it of items) {
    if (it.mat.noShadow) continue; const { P, t: T, closed } = occluder(it, cell, fine), B = spare('depth', Float32Array, P.length);
    along(P, B, X0, X1, X2, Y0, Y1, Y2, d0, d1, d2, ox, oy);
    stamp(Z, size, B, T, closed);
  }
  return { Z, size, X0, X1, X2, Y0, Y1, Y2, d0, d1, d2, ox: ox - .5, oy: oy - .5, far: NONE, near: NONE, grid: 0, n: 0 };
}
/** The highest and the lowest depth of every small square, so that most places are known to be lit or dark at a glance. */
function glance(m: DepthMap, r: number) {
  const { Z, size } = m, g = m.grid = r > 1 ? 3 : 2, n = m.n = ((size - 1) >> g) + 1, H = m.far = new Float32Array(n * n).fill(-1e9);
  const L = m.near = new Float32Array(n * n).fill(1e9);
  for (let y = 0, k = 0; y < size; y++) for (let x = 0, o = (y >> g) * n; x < size; x++, k++) {
    const z = Z[k], q = o + (x >> g);
    if (z > H[q]) H[q] = z;
    if (z < L[q]) L[q] = z;
  }
  return m;
}
/** Share of the light that gets to a point, over a soft square of `r` texels. */
function seen(m: DepthMap, x: number, y: number, z: number, bias: number, r: number) {
  const u = x * m.X0 + y * m.X1 + z * m.X2 + m.ox, v = x * m.Y0 + y * m.Y1 + z * m.Y2 + m.oy, w = x * m.d0 + y * m.d1 + z * m.d2 + bias;
  const n = m.size, Z = m.Z, i = floor(u), j = floor(v);
  let i0 = i - r, i1 = i + r + 1, j0 = j - r, j1 = j + r + 1; if (i0 < 0 || j0 < 0 || i1 >= n || j1 >= n) return 1;
  {
    const g = m.grid, H = m.far, L = m.near, a0 = i0 >> g, a1 = i1 >> g, b1 = j1 >> g;
    let all = true, none = true;
    for (let b = j0 >> g; b <= b1; b++) for (let a = a0, o = b * m.n + a0; a <= a1; a++, o++) { if (H[o] > w) all = false; if (L[o] <= w) none = false; }
    if (all) return 1;
    if (none) return 0;
  }
  const fu = u - i, fv = v - j; let sum = 0;
  for (let b = j0; b <= j1; b++) {
    const o = b * n;
    let row = 0;
    if (Z[o + i0] <= w) row += 1 - fu;
    for (let a = i0 + 1; a < i1; a++) if (Z[o + a] <= w) row++;
    if (Z[o + i1] <= w) row += fu;
    sum += b === j0 ? row * (1 - fv) : b === j1 ? row * fv : row;
  }
  const s = 2 * r + 1; return sum / (s * s);
}

function turned(P: Float32Array, t: Uint32Array, far: number, on: Uint8Array, F: Uint32Array) {
  let m = 0;
  for (let q = 0; q < t.length; q += 3) {
    const a = t[q] * 3, b = t[q + 1] * 3, c = t[q + 2] * 3, x = P[a], y = P[a + 1], z = P[a + 2], ux = P[b] - x, uy = P[b + 1] - y;
    const uz = P[b + 2] - z, vx = P[c] - x, vy = P[c + 1] - y, vz = P[c + 2] - z, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx, dot = -nx * x + ny * (.3 - y) + nz * (far - z);
    if (dot > -.12 * far * sqrt(nx * nx + ny * ny + nz * nz)) {
      on[F[m] = t[q]] = on[F[m + 1] = t[q + 1]] = on[F[m + 2] = t[q + 2]] = 1;
      m += 3;
    }
  }
  return m;
}
/** Which points the camera can see at all, those of a triangle that faces it, from wherever a picture is taken; and those triangles. */
function facing(it: Item, far: number) {
  const { P, t } = it, n = P.length / 3, on = new Uint8Array(n);
  if (it.mat.twoSided) {
    it.front = t;
    return on.fill(1);
  }
  const F = spare('front', Uint32Array, t.length);
  it.front = F.slice(0, turned(P, t, far, on, F)); return on;
}
/** The light of the room for each direction, and what of it reaches every vertex. */
export function roomLight(items: Item[], look: Look, {
  dirs = 72, size = 320, open = false, cell = 1.5 * 2 * REACH / size, far = 6.5, grain = 0, rounds = 4
}: Light = {}) {
  const Z = open ? undefined : new Float32Array(size * size), soft: { it: Item; list: Uint32Array; own: Float32Array; bare: number }[] = [];
  for (const it of items) {
    const n = it.P.length / 3, on = facing(it, far), list = spare('list', Uint32Array, n); const m = chosen(on, list, n);
    it.amb = new Float32Array(n * 3);
    it.ao = new Float32Array(n); it.lit = on; soft.push({ it, list: list.slice(0, m), own: new Float32Array(m), bare: it.mat.bare ?? 0 });
  }
  for (let k = 0; k < dirs; k++) {
    const dy = 1 - (2 * k + 1) / dirs, r = sqrt(1 - dy * dy), a = k * 2.39996323, d = [r * sin(a), dy, r * cos(a)];
    const m = open ? null : depth(items, d, size, cell, Z, grain);
    const [l0, l1, l2] = look.room(d), dx = d[0], dz = d[2];
    for (const { it, list, own, bare } of soft) {
      if (bare) rest(it.N, it.amb, it.ao, list, own, dx, dy, dz, l0, l1, l2, bare);
      else if (m) reach(it.P, it.N, it.amb, it.ao, list, own, m, l0, l1, l2); else rest(it.N, it.amb, it.ao, list, own, dx, dy, dz, l0, l1, l2, 1);
    }
  }
  for (const { it, list, own } of soft) share(it.amb, it.ao, list, own, 4 / dirs);
  for (const { it } of soft) if (!it.mat.bare) even(it, rounds);
}
function chosen(on: Uint8Array, list: Uint32Array, n: number) { let m = 0; for (let i = 0; i < n; i++) if (on[i]) { list[m] = i; m++; } return m; }
function share(amb: Float32Array, ao: Float32Array, list: Uint32Array, own: Float32Array, k: number) {
  for (let i = 0; i < list.length; i++) { const q = list[i]; ao[q] /= max(own[i], 1e-6); amb[q * 3] *= k; amb[q * 3 + 1] *= k; amb[q * 3 + 2] *= k; }
}
function rest(
  N: Float32Array, amb: Float32Array, ao: Float32Array, list: Uint32Array, own: Float32Array, dx: number, dy: number, dz: number, l0: number, l1: number,
  l2: number, bare: number
) {
  for (let q = 0; q < list.length; q++) {
    const v = list[q], i = v * 3, nl = N[i] * dx + N[i + 1] * dy + N[i + 2] * dz;
    if (nl <= 0) continue;
    const s = nl * bare;
    own[q] += nl;
    ao[v] += s;
    amb[i] += s * l0;
    amb[i + 1] += s * l1;
    amb[i + 2] += s * l2;
  }
}
function reach(
  P: Float32Array, N: Float32Array, amb: Float32Array, ao: Float32Array, list: Uint32Array, own: Float32Array, m: DepthMap, l0: number, l1: number, l2: number
) {
  const { Z, size: n, X0, X1, X2, Y0, Y1, Y2, d0, d1, d2, ox, oy } = m, last = n - 1, e = .016;
  for (let q = 0; q < list.length; q++) {
    const c = list[q], i = c * 3, nx = N[i], ny = N[i + 1], nz = N[i + 2], nl = nx * d0 + ny * d1 + nz * d2; if (nl <= 0) continue; own[q] += nl;
    const x = P[i] + nx * e, y = P[i + 1] + ny * e, z = P[i + 2] + nz * e, u = x * X0 + y * X1 + z * X2 + ox;
    const v = x * Y0 + y * Y1 + z * Y2 + oy, w = x * d0 + y * d1 + z * d2 + .006, a = floor(u), b = floor(v); let s = nl;
    if (a >= 0 && b >= 0 && a < last && b < last) {
      const fu = u - a, fv = v - b, o = b * n + a;
      s *= ((Z[o] <= w ? 1 - fu : 0) + (Z[o + 1] <= w ? fu : 0)) * (1 - fv) + ((Z[o + n] <= w ? 1 - fu : 0) + (Z[o + n + 1] <= w ? fu : 0)) * fv;
      if (s === 0) continue;
    }
    ao[c] += s; amb[i] += s * l0; amb[i + 1] += s * l1; amb[i + 2] += s * l2;
  }
}
/** Every point takes some of its neighbours' light: that is what soft clay does, and it hides that the room is a few dozen lamps. */
function even({ t, amb, ao, lit }: Item, times: number) {
  const n = ao.length, S = spare('even', Float32Array, n * 5), T = spare('evenT', Uint32Array, t.length), l = within(t, lit, T);
  while (times--) { S.fill(0, 0, n * 5); ask(T, l, amb, ao, S); take(S, n, amb, ao); }
}
function within(t: Uint32Array, lit: Uint8Array, T: Uint32Array) {
  let l = 0;
  for (let i = 0; i < t.length; i += 3) if (lit[t[i]] && lit[t[i + 1]] && lit[t[i + 2]]) { T[l] = t[i]; T[l + 1] = t[i + 1]; T[l + 2] = t[i + 2]; l += 3; }
  return l;
}
function ask(T: Uint32Array, l: number, amb: Float32Array, ao: Float32Array, S: Float32Array) {
  for (let i = 0; i < l; i += 3) {
    const a = T[i], b = T[i + 1], c = T[i + 2], a3 = a * 3, b3 = b * 3, c3 = c * 3, A = a * 5, B = b * 5, C = c * 5, r0 = amb[a3];
    const r1 = amb[b3], r2 = amb[c3], g0 = amb[a3 + 1], g1 = amb[b3 + 1], g2 = amb[c3 + 1], h0 = amb[a3 + 2], h1 = amb[b3 + 2];
    const h2 = amb[c3 + 2], o0 = ao[a], o1 = ao[b], o2 = ao[c];
    S[A] += r1 + r2;
    S[A + 1] += g1 + g2;
    S[A + 2] += h1 + h2;
    S[A + 3] += o1 + o2;
    S[A + 4] += 2;
    S[B] += r0 + r2;
    S[B + 1] += g0 + g2;
    S[B + 2] += h0 + h2; S[B + 3] += o0 + o2; S[B + 4] += 2; S[C] += r0 + r1; S[C + 1] += g0 + g1; S[C + 2] += h0 + h1; S[C + 3] += o0 + o1; S[C + 4] += 2;
  }
}
function take(S: Float32Array, n: number, amb: Float32Array, ao: Float32Array) {
  for (let q = 0, o = 0, j = 0; q < n; q++, o += 5, j += 3) {
    const w = S[o + 4];
    if (w) {
      const k = .7 / w;
      amb[j] = amb[j] * .3 + S[o] * k;
      amb[j + 1] = amb[j + 1] * .3 + S[o + 1] * k;
      amb[j + 2] = amb[j + 2] * .3 + S[o + 2] * k;
      ao[q] = ao[q] * .3 + S[o + 3] * k;
    }
  }
}

/** Tables for the powers every sample needs. */
const table = (n: number, f: (v: number) => number) => { const T = new Float32Array(n + 2); for (let i = 0; i <= n + 1; i++) T[i] = f(i / n); return T; };
const HUE = table(512, h => h ** 1.1 * .55 + .45 * h), RED = table(512, s => s ** .72), BLUE = table(512, s => s ** 1.06);
const GAMMA = table(4096, v => { v *= v; return 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055); });
const read = (T: Float32Array, n: number, v: number) => { const i = v * n, k = floor(i); return T[k] + (T[k + 1] - T[k]) * (i - k); };
const gamma = (v: number) => v >= 1 ? 255 : read(GAMMA, 4096, sqrt(v));
/** Straight in the middle, soft at the top, so that nothing burns out. */
const film = (v: number) => v < .55 ? v : .55 + .45 * (1 - 1 / (1 + (v - .55) / .45 * 1.02));

function project(P: Float32Array, V: Float32Array, far: number, S: number, ox: number, oy: number, cx: number, cy: number) {
  for (let i = 0; i < P.length; i += 3) {
    const w = 1 / (far - P[i + 2]), k = far * w * S;
    V[i] = ox + (P[i] - cx) * k;
    V[i + 1] = oy - (P[i + 1] - cy) * k;
    V[i + 2] = w;
  }
}
/** Triangles into the picture: the nearest one of every sample. */
function put(
  T: Uint32Array, V: Float32Array, p: Float32Array, hole: Hole | null, lift: number, both: boolean, tag: number, Z: Float32Array, I: Int32Array, W: number,
  H: number
) {
  for (let q = 0, id = tag; q < T.length; q += 3, id++) {
    const a = T[q] * 3, b = T[q + 1] * 3, c = T[q + 2] * 3, ax = V[a], ay = V[a + 1], bx = V[b], by = V[b + 1], ex = V[c], ey = V[c + 1];
    const area = (bx - ax) * (ey - ay) - (by - ay) * (ex - ax); if (area > -1e-9 && (area < 1e-9 || !both)) continue;
    let x0 = ax < bx ? ax : bx, x1 = ax > bx ? ax : bx, y0 = ay < by ? ay : by, y1 = ay > by ? ay : by;
    if (ex < x0) x0 = ex; if (ex > x1) x1 = ex; if (ey < y0) y0 = ey; if (ey > y1) y1 = ey;
    x0 = ceil(x0 - .5);
    x1 = floor(x1 - .5);
    y0 = ceil(y0 - .5);
    y1 = floor(y1 - .5); if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 >= W) x1 = W - 1; if (y1 >= H) y1 = H - 1; if (x0 > x1 || y0 > y1) continue;
    const ia = 1 / area, aw = V[a + 2], bw = V[b + 2], cw = V[c + 2], ux = (by - ey) * ia, uy = (ex - bx) * ia, vx = (ey - ay) * ia, vy = (ax - ex) * ia;
    for (let y = y0; y <= y1; y++) {
      const px = x0 + .5 - ex, py = y + .5 - ey; let u = px * ux + py * uy, v = px * vx + py * vy;
      for (let x = x0, k = y * W + x0; x <= x1; x++, k++, u += ux, v += vx) {
        const w = 1 - u - v; if (u < -1e-5 || v < -1e-5 || w < -1e-5) continue; const z = u * aw + v * bw + w * cw + lift; if (z <= Z[k]) continue;
        if (hole !== null) {
          const e = u * aw, f = v * bw, g = w * cw, s = 1 / (e + f + g);
          if (hole((p[a] * e + p[b] * f + p[c] * g) * s, (p[a + 1] * e + p[b + 1] * f + p[c + 1] * g) * s, (p[a + 2] * e + p[b + 2] * f + p[c + 2] * g) * s))
            continue;
        }
        Z[k] = z; I[k] = id;
      }
    }
  }
}
/** The maps of the lamp and of the two lamps behind. */
export function lampMaps(items: Items, look: Look, { shadow = 512, lamps = 7, rim = 384, soft = 2, grain = 0 }: Light = {}): Maps {
  const have = items.maps, key = have ? have.key : [], kd = unit(look.key.d), kx = unit(cross([0, 1, 0], kd)), ky = cross(kd, kx);
  for (let i = key.length; i < lamps; i++) {
    const a = i * 2.4, r = lamps > 1 ? look.key.size * sqrt((i + .5) / lamps) : 0;
    key.push(glance(depth(items, unit([0, 1, 2].map(j => kd[j] + (kx[j] * cos(a) + ky[j] * sin(a)) * r)), shadow, grain), soft));
  }
  return items.maps = have || { key, rims: look.rims.map(r => ({ c: r.c, d: unit(r.d), map: glance(depth(items, unit(r.d), rim, grain), 4) })) };
}
// One look at every pixel; more only where several things meet in it or where it stands out from the next one. Four rows are at hand:
// the colour of every pixel, what it holds (0 nothing, 1 one thing, 2 several), and how much of each lamp gets there. That is the
// same for every sample of a thing in one pixel; less than nothing means not known yet.
// What the functions of one picture share stands out here, not in draw: functions made anew for every picture are made fast anew for every one.
const NONE = new Float32Array(0), four = <T>(f: (i: number) => T) => [0, 1, 2, 3].map(f), SKIM = 3 / 255, bg = [0, 0, 0], out = new Float64Array(3);
let Z = NONE, I = new Int32Array(0), W = 0, rw = 0, rh = 0, ss = 2, shown: Plain[] = [], stage: Stage, lampsN = 1, skim = false, tol = 0, loud = 0;
/** The colours, the same as the eye sees them, what is held, and the lamps. */
let here = NONE, Cs = four(() => NONE), Ds = Cs, Ks = four(() => new Uint8Array(0)), Ls = Cs;
/** How much two pixels differ. */
function apart(A: Float32Array, a: number, B: Float32Array, b: number) {
  let d = A[a] - B[b], e = A[a + 1] - B[b + 1], f = A[a + 2] - B[b + 2];
  if (d < 0) d = -d;
  if (e < 0) e = -e;
  if (f < 0) f = -f;
  return d > e ? d > f ? d : f : e > f ? e : f;
}
/** Shadows are many pixels soft: between two places of one thing that agree, the light is the mean of theirs. */
function between(L: Float32Array, o: number, A: Float32Array, a: number, B: Float32Array, b: number, ka: number, kb: number) {
  if (I[ka] >> 20 !== I[kb] >> 20) return;
  const d = Z[ka] - Z[kb];
  if (d > 8e-4 || d < -8e-4) return;
  for (let i = 0; i < lampsN; i++) { const u = A[a + i], v = B[b + i], e = u - v; if (u >= 0 && v >= 0 && e < .12 && e > -.12) L[o + i] = (u + v) / 2; }
}
/** In a large picture that goes for the colour too, where the two are as good as equal: then nothing is worked out in between. */
function alike(x: number, y: number, xa: number, ya: number, xb: number, yb: number, C: Float32Array, id: number) {
  const ka = ya * ss * W + xa * ss, kb = yb * ss * W + xb * ss;
  if (I[ka] >> 20 !== id || I[kb] >> 20 !== id || shown[id].bare > 0) return false; const d = Z[ka] - Z[kb]; if (d > 8e-4 || d < -8e-4) return false;
  const A = Ds[ya & 3], B = Ds[yb & 3], a = xa * 3, b = xb * 3;
  if (apart(A, a, B, b) > SKIM) return false; const E = Cs[ya & 3], F = Cs[yb & 3], D = Ds[y & 3], c = x * 3;
  for (let i = 0; i < 3; i++) {
    C[c + i] = (E[a + i] + F[b + i]) / 2;
    D[c + i] = (A[a + i] + B[b + i]) / 2;
  }
  return true;
}
function look1(x: number, y: number, C: Float32Array, K: Uint8Array, L: Float32Array) {
  const k = y * ss * W + x * ss, id = I[k] >> 20;
  let same = true, any = id >= 0;
  for (let j = 0; j < ss; j++) for (let i = 0, q = k + j * W; i < ss; i++, q++) {
    const e = I[q] >> 20;
    if (e !== id) same = false;
    if (e >= 0) any = true;
  }
  if (!any) { K[x] = 0; return; } if (!same) { K[x] = 2; return; } K[x] = 1; const o = x * lampsN;
  if (y & 1) {
    const A = Ls[y - 1 & 3], B = Ls[y + 1 & 3];
    if (y + 1 < rh && Ks[y - 1 & 3][x] === 1 && Ks[y + 1 & 3][x] === 1 && I[k - ss * W] >> 20 === id) {
      if (skim && alike(x, y, x, y - 1, x, y + 1, C, id)) return;
      between(L, o, A, o, B, o, k - ss * W, k + ss * W);
    }
  }
  else if (x & 1 && x + 1 < rw && K[x - 1] === 1 && K[x + 1] === 1 && I[k - ss] >> 20 === id) {
    if (skim && alike(x, y, x - 1, y, x + 1, y, C, id)) return;
    between(L, o, L, o - lampsN, L, o + lampsN, k - ss, k + ss);
  }
  shade(stage, shown[id], I[k] & 1048575, x * ss + .5, y * ss + .5, out, L, o);
  const c = x * 3, D = Ds[y & 3]; D[c] = sqrt(C[c] = out[0]); D[c + 1] = sqrt(C[c + 1] = out[1]); D[c + 2] = sqrt(C[c + 2] = out[2]);
}
function first(y: number) {
  const C = Cs[y & 3], K = Ks[y & 3], L = Ls[y & 3];
  L.fill(-1);
  if (y & 1) for (let x = 0; x < rw; x++) look1(x, y, C, K, L); else {
    for (let x = 0; x < rw; x += 2) look1(x, y, C, K, L);
    for (let x = 1; x < rw; x += 2) look1(x, y, C, K, L);
  }
}
/** One row of the picture, pixel by pixel. */
function develop(y: number, px: Uint8ClampedArray, back: Backdrop | undefined, fade: Point | undefined, rx: number, ry: number, width: number, height: number) {
  const n = ss * ss, C1 = Cs[y & 3], D0 = Ds[y - 1 & 3], D1 = Ds[y & 3], D2 = Ds[y + 1 & 3], K0 = Ks[y - 1 & 3], K1 = Ks[y & 3];
  const K2 = Ks[y + 1 & 3], L1 = Ls[y & 3];
  for (let x = 0; x < rw; x++) {
    const c = x * 3, o = (y * rw + x) * 4; let r = 0, g = 0, b = 0, a = 0;
    let odd = 9;
    if (ss > 1 && K1[x] === 1) {
      odd = 0;
      if (x > 0 && K1[x - 1] === 1) odd = apart(D1, c, D1, c - 3);
      if (odd < loud && x + 1 < rw && K1[x + 1] === 1) odd = max(odd, apart(D1, c, D1, c + 3));
      if (odd < loud && y > 0 && K0[x] === 1) odd = max(odd, apart(D1, c, D0, c));
      if (odd < loud && y + 1 < rh && K2[x] === 1) odd = max(odd, apart(D1, c, D2, c));
    }
    if (odd < loud) {
      r = C1[c]; g = C1[c + 1]; b = C1[c + 2]; let k = n;
      if (odd > tol) {
        const id = I[(y * ss + ss - 1) * W + x * ss + ss - 1];
        shade(stage, shown[id >> 20], id & 1048575, (x + 1) * ss - .5, (y + 1) * ss - .5, out, L1, x * lampsN);
        r += out[0];
        g += out[1];
        b += out[2];
        k = n / 2;
      }
      r *= k; g *= k; b *= k; a = n;
    }
    else if (ss === 1 || K1[x]) {
      const one = ss > 1 && K1[x] === 1; let who = -1;
      for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) {
        const k = (y * ss + j) * W + x * ss + i, id = I[k]; if (id < 0) continue; a++;
        if (i + j === 0 && one) {
          r += C1[c];
          g += C1[c + 1];
          b += C1[c + 2];
          continue;
        }
        if (!one && id >> 20 !== who) { who = id >> 20; here.fill(-1); }
        shade(stage, shown[id >> 20], id & 1048575, x * ss + i + .5, y * ss + j + .5, out, one ? L1 : here, one ? x * lampsN : 0);
        r += out[0]; g += out[1]; b += out[2];
      }
    }
    if (fade && a) {
      let k = 0;
      for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) {
        const id = I[(y * ss + j) * W + x * ss + i];
        if (id < 0) continue;
        const it = shown[id >> 20];
        k += it.fades ? step(fade[0], fade[1], heightAt(it, id & 1048575, x * ss + i + .5, y * ss + j + .5)) : 1;
      }
      if (k < a) { const e = k / a; r *= e; g *= e; b *= e; a = k; }
    }
    if (back) {
      if (a < n) { back((x + rx + .5) / width, (y + ry + .5) / height, bg); const e = n - a; r += film(bg[0]) * e; g += film(bg[1]) * e; b += film(bg[2]) * e; }
      px[o] = gamma(r / n);
      px[o + 1] = gamma(g / n);
      px[o + 2] = gamma(b / n);
      px[o + 3] = 255;
    }
    else if (a) { px[o] = gamma(r / a); px[o + 1] = gamma(g / a); px[o + 2] = gamma(b / a); px[o + 3] = a / n * 255; }
  }
}
/** The camera looks along -z from far enough away to be kind to a face. `plain` is how much two neighbours may differ (of
    255) before a pixel is looked at more than once. */
export function draw(items: Items, look: Look, {
  width, height, ss: samples = 2, scale, cx = 0, cy = .3, far = 6.5, shadow, lamps, rim, grain, soft = 2, back, only, trim, fade, region, plain = 5
}: Shot): Picture {
  const [rx, ry, w, h] = region ?? [0, 0, width, height];
  const { key: maps, rims } = lampMaps(items, look, { shadow, lamps, rim, soft, grain }), H = h * samples, S = scale * samples;
  const all = w * samples * H, ox = (width / 2 - rx) * samples, oy = (height / 2 - ry) * samples, kd = unit(look.key.d);
  ss = samples; rw = w; rh = h; W = w * ss; Z = spare('Z', Float32Array, all).fill(-1e9, 0, all); I = spare('I', Int32Array, all).fill(-1, 0, all); shown = [];
  for (const it of items) {
    if (only && !only(it)) continue;
    const { P, p, mat } = it, T = it.front ?? it.t, n = P.length, own = mat.hole || undefined;
    const hole = trim && mat.throat ? (x: number, y: number, z: number) => trim(x, y, z, mat) || own?.(x, y, z) : own, lift = mat.lift ?? 0;
    const both = !!mat.twoSided, tag = shown.length * 1048576;
    const V = it.V && it.V.length === n ? it.V : it.V = new Float32Array(n); project(P, V, far, S, ox, oy, cx, cy);
    shown.push(plainly(it, V)); put(T, V, p, hole || null, lift, both, tag, Z, I, W, H);
  }
  lampsN = 1 + rims.length;
  stage = { maps, rims, soft, K: look.key.c, k0: kd[0], k1: kd[1], k2: kd[2], cx, cy, far };
  skim = scale >= 250 && ss > 1;
  // small pictures are looked at more closely: they have few pixels, and each counts
  tol = plain * min(1, max(.15, width / 420)) / 255; loud = 4 * tol;
  here = new Float32Array(lampsN);
  Cs = four(() => new Float32Array(rw * 3));
  Ds = four(() => new Float32Array(rw * 3));
  Ks = four(() => new Uint8Array(rw)); Ls = four(() => new Float32Array(rw * lampsN)); const px = new Uint8ClampedArray(rw * rh * 4);
  for (let y = 0; y < rh; y++) {
    // every second row lies between two that are known
    if (ss > 1) { if (y === 0) first(0); if (!(y & 1)) { if (y + 2 < rh) first(y + 2); if (y + 1 < rh) first(y + 1); } }
    develop(y, px, back, fade, rx, ry, width, height);
  }
  shown = []; return { width: w, height: h, data: px };
}
/** Everything a sample asks of its thing, always in the same order: records of many shapes are slow to read. */
const plainly = (it: Item, V: Float32Array): Plain => {
  const m = it.mat, c = m.c ?? [0, 0, 0];
  return {
    it, P: it.P, N: it.N, p: it.p, uv: it.uv ?? null, amb: it.amb, ao: it.ao, V, T: it.front ?? it.t, paint: m.paint ?? null, c0: c[0], c1: c[1], c2: c[2],
    gloss: m.gloss ?? .12, power: m.power ?? 18, skin: m.skin ? 1 : 0, bare: m.bare ?? 0, comb: it.comb ? it.comb.deep : 0, ribs: it.ribs ?? 0,
    twist: it.twist ?? 0, wide: it.comb ? it.comb.wide : null, rows: it.comb ? it.comb.rows : 0, deep: m.deep ?? .75, sheen: m.sheen ?? 0, rim: m.rim ?? 1,
    both: !!m.twoSided, fades: !!m.throat && !m.skin
  };
};
/** How high on its thing, before the pose, a sample lies. */
const heightAt = ({ p, V, T }: Plain, id: number, px: number, py: number) => {
  const A = T[id * 3] * 3, B = T[id * 3 + 1] * 3, C = T[id * 3 + 2] * 3, ax = V[A], ay = V[A + 1], bx = V[B], by = V[B + 1], ex = V[C];
  const ey = V[C + 1], ia = 1 / ((bx - ax) * (ey - ay) - (by - ay) * (ex - ax));
  const u0 = ((bx - px) * (ey - py) - (by - py) * (ex - px)) * ia, v0 = ((ex - px) * (ay - py) - (ey - py) * (ax - px)) * ia;
  const u = u0 * V[A + 2], v = v0 * V[B + 2], w = (1 - u0 - v0) * V[C + 2]; return (p[A + 1] * u + p[B + 1] * v + p[C + 1] * w) / (u + v + w);
};
/** v to the power p, multiplied out where p is whole. */
const raise = (v: number, p: number) => { if (p !== (p | 0) || p > 255) return v ** p; let r = 1; while (p) { if (p & 1) r *= v; v *= v; p >>= 1; } return r; };
const s = {
  x: 0, y: 0, z: 0, u: 0, v: 0, ao: 0, gloss: 0, power: 0, nx: 0, ny: 0, nz: 0, glow: 0, lit: 1, vx: 0, vy: 0, vz: 0, tint: null
} as unknown as Sample;
const col = [0, 0, 0];
/** The colour of one sample of triangle `id`, as the film sees it. */
function shade(stage: Stage, it: Plain, id: number, px: number, py: number, out: Float64Array, know: Float32Array, at: number) {
  const { P, N, p, V, uv, amb, T, skin } = it, a = T[id * 3], b = T[id * 3 + 1], c = T[id * 3 + 2], A = a * 3, B = b * 3, C = c * 3;
  const ax = V[A], ay = V[A + 1], bx = V[B], by = V[B + 1], ex = V[C], ey = V[C + 1];
  const ia = 1 / ((bx - ax) * (ey - ay) - (by - ay) * (ex - ax));
  let u = ((bx - px) * (ey - py) - (by - py) * (ex - px)) * ia, v = ((ex - px) * (ay - py) - (ey - py) * (ax - px)) * ia, w = 1 - u - v;
  u *= V[A + 2]; v *= V[B + 2]; w *= V[C + 2];
  {
    const l = 1 / (u + v + w);
    u *= l;
    v *= l;
    w *= l;
  }
  const X = P[A] * u + P[B] * v + P[C] * w, Y = P[A + 1] * u + P[B + 1] * v + P[C + 1] * w, Q = P[A + 2] * u + P[B + 2] * v + P[C + 2] * w;
  let nx = N[A] * u + N[B] * v + N[C] * w, ny = N[A + 1] * u + N[B + 1] * v + N[C + 1] * w;
  let nz = N[A + 2] * u + N[B + 2] * v + N[C + 2] * w, vx = stage.cx - X, vy = stage.cy - Y, vz = stage.far - Q;
  {
    const e = 1 / sqrt(vx * vx + vy * vy + vz * vz);
    vx *= e;
    vy *= e;
    vz *= e;
  }
  { const e = 1 / (sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= e; ny *= e; nz *= e; }
  if (it.both && nx * vx + ny * vy + nz * vz < 0) { nx = -nx; ny = -ny; nz = -nz; }
  if (it.comb > 0 && uv !== null && it.wide !== null) {
    // The slope of the groove this place lies in: across the roll, more on its narrow sides than on its broad ones.
    const u0 = uv[a * 2], v0 = uv[a * 2 + 1], u1 = uv[b * 2] - u0, v1 = uv[b * 2 + 1] - v0, u2 = uv[c * 2] - u0, v2 = uv[c * 2 + 1] - v0;
    const k = u1 * v2 - u2 * v1 < 0 ? -1 : 1;
    const tx = ((P[C] - P[A]) * u1 - (P[B] - P[A]) * u2) * k, ty = ((P[C + 1] - P[A + 1]) * u1 - (P[B + 1] - P[A + 1]) * u2) * k;
    const tz = ((P[C + 2] - P[A + 2]) * u1 - (P[B + 2] - P[A + 2]) * u2) * k;
    let qx = ty * nz - tz * ny, qy = tz * nx - tx * nz, qz = tx * ny - ty * nx; const l = sqrt(qx * qx + qy * qy + qz * qz);
    if (l > 1e-9) {
      const U = u0 + u1 * v + u2 * w, W = v0 + v1 * v + v2 * w, g = ringAt(U) + it.twist * W, r = it.wide[floor(W * it.rows + .5)];
      const sg = sin(g), phase = it.ribs * g + 3 * W;
      const slope = .8 * it.comb * .5 * it.ribs * sin(phase) / (1 - it.comb * (.5 + .5 * cos(phase))) / (r * sg * sg + (1 - sg * sg) / r) / l;
      nx -= qx * slope; ny -= qy * slope; nz -= qz * slope; const e = 1 / sqrt(nx * nx + ny * ny + nz * nz); nx *= e; ny *= e; nz *= e;
    }
  }
  let gloss = it.gloss, power = it.power, glow = 0, lit = 1, c0 = 0, c1 = 0, c2 = 0;
  if (it.paint !== null) {
    s.it = it.it;
    s.x = p[A] * u + p[B] * v + p[C] * w; s.y = p[A + 1] * u + p[B + 1] * v + p[C + 1] * w; s.z = p[A + 2] * u + p[B + 2] * v + p[C + 2] * w;
    if (uv !== null) {
      s.u = uv[a * 2] * u + uv[b * 2] * v + uv[c * 2] * w;
      s.v = uv[a * 2 + 1] * u + uv[b * 2 + 1] * v + uv[c * 2 + 1] * w;
    } else { s.u = .25; s.v = .6; }
    s.ao = it.ao[a] * u + it.ao[b] * v + it.ao[c] * w;
    s.gloss = gloss; s.power = power; s.nx = nx; s.ny = ny; s.nz = nz; s.glow = 0; s.lit = 1; s.vx = vx; s.vy = vy; s.vz = vz; s.tint = null;
    it.paint(s, col); c0 = col[0]; c1 = col[1]; c2 = col[2]; nx = s.nx; ny = s.ny; nz = s.nz; gloss = s.gloss; power = s.power; glow = s.glow; lit = s.lit;
  } else { c0 = it.c0; c1 = it.c1; c2 = it.c2; }
  // The lamp: goes round a form a little, reddest furthest round on skin.
  const { maps, rims, K, k0, k1, k2 } = stage, nl = nx * k0 + ny * k1 + nz * k2;
  let sh = 0;
  if (it.bare > 0) sh = it.bare; else if (nl > (skin ? -.34 : -.16)) {
    sh = know[at];
    if (sh < 0) {
      const e = .014 + .016 * (1 - max(nl, 0)), x = X + nx * e, y = Y + ny * e, z = Q + nz * e;
      sh = 0;
      for (let i = 0; i < maps.length; i++) sh += seen(maps[i], x, y, z, .01, stage.soft);
      know[at] = sh /= maps.length;
    }
  }
  const top = max(c0, c1, c2) + 1e-4, nv = max(0, nx * vx + ny * vy + nz * vz), edge = 1 - nv, h0 = c0 / top, h1 = c1 / top, h2 = c2 / top; let spec = 0;
  if (nl > 0 && sh > 0 && gloss > 0) {
    let hx = k0 + vx, hy = k1 + vy, hz = k2 + vz;
    const e = 1 / sqrt(hx * hx + hy * hy + hz * hz), nh = (nx * hx + ny * hy + nz * hz) * e;
    if (nh > 0) spec = gloss * raise(nh, power) * (power + 8) / 24 * sh * nl;
  }
  const dp = it.deep, sheen = it.sheen, a0 = amb[A] * u + amb[B] * v + amb[C] * w;
  const a1 = amb[A + 1] * u + amb[B + 1] * v + amb[C + 1] * w, a2 = amb[A + 2] * u + amb[B + 2] * v + amb[C + 2] * w;
  // What only comes from the room has been on the clay beside it first: deeper and more colourful, never grey.
  let r = lamp(nl, skin ? .34 : .16, skin ? read(RED, 512, sh) : sh, K[0], a0, c0, h0, dp) + spec * K[0] * (1 - sheen + h0 * sheen);
  let g = lamp(nl, skin ? .17 : .16, sh, K[1], a1, c1, h1, dp) + spec * K[1] * (1 - sheen + h1 * sheen);
  let q = lamp(nl, skin ? .11 : .16, skin ? read(BLUE, 512, sh) : sh, K[2], a2, c2, h2, dp) + spec * K[2] * (1 - sheen + h2 * sheen);
  for (let i = 0; i < rims.length; i++) {
    const R = rims[i], d = R.d, rl = nx * d[0] + ny * d[1] + nz * d[2];
    if (rl <= 0) continue;
    let f = rl * (skin ? min(1, rl * 2.2) : 1) * (.12 + edge * edge * it.rim);
    if (f < .002) continue;
    let z = know[at + 1 + i];
    if (z < 0) z = know[at + 1 + i] = seen(R.map, X + nx * .015, Y + ny * .015, Q + nz * .015, .008, skin ? 4 : 1);
    if (z === 0) continue;
    f *= z;
    const e = R.c;
    r += f * e[0] * (c0 * .7 + .3 * sqrt(c0));
    g += f * e[1] * (c1 * .7 + .3 * sqrt(c1));
    q += f * e[2] * (c2 * .7 + .3 * sqrt(c2));
  }
  if (lit !== 1) {
    r *= lit;
    g *= lit;
    q *= lit;
  }
  if (glow) { const t = s.tint; r += glow * (t ? t[0] : 1); g += glow * (t ? t[1] : 1); q += glow * (t ? t[2] : 1); }
  const M = max(r, g, q, 1e-6), k = film(M) / M * .82; out[0] = r * k + film(r) * .18; out[1] = g * k + film(g) * .18; out[2] = q * k + film(q) * .18;
}
function lamp(nl: number, wrap: number, sh: number, K: number, am: number, c: number, hue: number, dp: number) {
  let t = (nl + wrap) / (1 + wrap);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const key = t * (.45 + .55 * t) * sh * K; let deep = 1.15 - am * .75 - key * .5; deep = (deep < 0 ? 0 : deep > 1 ? 1 : deep) * dp;
  return c * (1 + (read(HUE, 512, hue < 0 ? 0 : hue) - 1) * deep) * (key + am);
}
