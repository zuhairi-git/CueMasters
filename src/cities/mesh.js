// A small solid modeller. Everything a city is made of ends up in one vertex buffer, so a whole
// skyline is a single draw call. 16 floats a vertex: position, normal, colour + glow, uv, material.
export const T = { plain: 0, glass: 1, masonry: 2, lamp: 3, metal: 4, paving: 5, led: 6, leaf: 7, stone: 8, clock: 9, sign: 10, holo: 11, beam: 12, cloth: 13 };
export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const hex = (h, linear = true) => { const n = parseInt(h.slice(1), 16); const c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => v / 255); return linear ? c.map(v => Math.pow(v, 2.2)) : c; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Mesh {
  constructor(linear = true) { this.a = new Float32Array(1 << 20); this.n = 0; this.linear = linear; this.stack = [[1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]]; this.s = { col: [.5, .5, .5], em: 0, type: 0, seed: 0, lit: 0, flood: 0, cw: 3.2, ch: 3.6 }; this.saved = []; }
  /** Sets paint for what follows: colour, glow, material type, seed, share of lit windows, floodlight. */
  p(o) { const s = this.s; for (const k in o) s[k] = k === 'col' && typeof o[k] === 'string' ? hex(o[k], this.linear) : o[k]; return this; }
  paint(col, type = T.plain, more = {}) { return this.p({ col, type, em: 0, lit: 0, flood: 0, seed: this.s.seed, ...more }); }
  get M() { return this.stack[this.stack.length - 1]; }
  /** Draws in a moved, turned and scaled frame. */
  at(x, y, z, fn, ry = 0, sc = 1, rz = 0, rx = 0) {
    const m = this.M, sx = Array.isArray(sc) ? sc : [sc, sc, sc];
    const cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz), cx = Math.cos(rx), sX = Math.sin(rx);
    // R = Ry * Rx * Rz, columns
    const r = [cy * cz + sy * sX * sz, cx * sz, -sy * cz + cy * sX * sz, -cy * sz + sy * sX * cz, cx * cz, sy * sz + cy * sX * cz, sy * cx, -sX, cy * cx];
    const o = new Array(12); for (let c = 0; c < 3; c++) for (let i = 0; i < 3; i++) o[c * 3 + i] = (m[i] * r[c * 3] + m[3 + i] * r[c * 3 + 1] + m[6 + i] * r[c * 3 + 2]) * sx[c];
    for (let i = 0; i < 3; i++) o[9 + i] = m[i] * x + m[3 + i] * y + m[6 + i] * z + m[9 + i];
    this.stack.push(o); fn(this); this.stack.pop(); return this;
  }
  v(p, n, u = 0, w = 0) {
    if ((this.n + 1) * 16 > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; }
    const m = this.M, s = this.s, a = this.a; let i = this.n++ * 16;
    const y = m[1] * p[0] + m[4] * p[1] + m[7] * p[2] + m[10];
    a[i++] = m[0] * p[0] + m[3] * p[1] + m[6] * p[2] + m[9]; a[i++] = y; a[i++] = m[2] * p[0] + m[5] * p[1] + m[8] * p[2] + m[11];
    // Inverse-scale the normal (columns are orthogonal).
    const l0 = m[0] ** 2 + m[1] ** 2 + m[2] ** 2, l1 = m[3] ** 2 + m[4] ** 2 + m[5] ** 2, l2 = m[6] ** 2 + m[7] ** 2 + m[8] ** 2;
    const q = [n[0] / l0, n[1] / l1, n[2] / l2]; const N = norm([m[0] * q[0] + m[3] * q[1] + m[6] * q[2], m[1] * q[0] + m[4] * q[1] + m[7] * q[2], m[2] * q[0] + m[5] * q[1] + m[8] * q[2]]);
    a[i++] = N[0]; a[i++] = N[1]; a[i++] = N[2]; a[i++] = s.col[0]; a[i++] = s.col[1]; a[i++] = s.col[2]; a[i++] = s.em; a[i++] = u; a[i++] = w;
    a[i++] = s.type; a[i++] = s.seed; a[i++] = s.lit; a[i++] = typeof s.flood === 'function' ? s.flood(y) : s.flood;
  }
  /** Four corners from bottom-left, anticlockwise seen from outside. `c` is a point inside the solid. */
  quad(a, b, c, d, uv = [0, 0, 1, 1], inside, nn) {
    let n = norm(cross(sub(b, a), sub(d, a))); if (!isFinite(n[0]) || dot(n, n) < .5) n = norm(cross(sub(c, b), sub(d, b)));
    if (inside && dot(n, sub(a, inside)) < 0) n = n.map(v => -v); if (nn) n = nn;
    const [u0, v0, u1, v1] = uv;
    this.v(a, n, u0, v0); this.v(b, n, u1, v0); this.v(c, n, u1, v1); this.v(a, n, u0, v0); this.v(c, n, u1, v1); this.v(d, n, u0, v1); return this;
  }
  tri(a, b, c, inside) { let n = norm(cross(sub(b, a), sub(c, a))); if (inside && dot(n, sub(a, inside)) < 0) n = n.map(v => -v); this.v(a, n); this.v(b, n, 1, 0); this.v(c, n, .5, 1); return this; }
  with(o, fn) { const k = { ...this.s }; this.p(o); fn(this); this.s = k; return this; }
  /** A box standing on y, centred on x and z. Facade materials get whole window cells on every wall. */
  box(x, y, z, w, h, d, top) {
    const s = this.s, X = w / 2, Z = d / 2, fac = s.type === T.glass || s.type === T.masonry || s.type === T.led || s.type === T.sign;
    const rows = Math.max(1, Math.round(h / s.ch)), cw = Math.max(1, Math.round(w / s.cw)), cd = Math.max(1, Math.round(d / s.cw));
    const a = fac ? cw : 1, b = fac ? cd : 1, r = fac ? rows : 1, Y = y + h;
    this.quad([x - X, y, z + Z], [x + X, y, z + Z], [x + X, Y, z + Z], [x - X, Y, z + Z], [0, 0, a, r], null, [0, 0, 1]);
    this.quad([x + X, y, z - Z], [x - X, y, z - Z], [x - X, Y, z - Z], [x + X, Y, z - Z], [50, 0, 50 + a, r], null, [0, 0, -1]);
    this.quad([x + X, y, z + Z], [x + X, y, z - Z], [x + X, Y, z - Z], [x + X, Y, z + Z], [100, 0, 100 + b, r], null, [1, 0, 0]);
    this.quad([x - X, y, z - Z], [x - X, y, z + Z], [x - X, Y, z + Z], [x - X, Y, z - Z], [150, 0, 150 + b, r], null, [-1, 0, 0]);
    const cap = () => this.quad([x - X, Y, z + Z], [x + X, Y, z + Z], [x + X, Y, z - Z], [x - X, Y, z - Z], [0, 0, 1, 1], null, [0, 1, 0]);
    if (fac || top) this.with(top || { col: s.col.map(v => v * .55), type: T.plain, em: 0 }, cap); else cap();
    return this;
  }
  /** Extrudes a convex outline (x, z pairs), optionally tapering towards `sc` and turning by `tw`. */
  prism(pts, y0, y1, sc = 1, tw = 0, steps = 1, top) {
    const s = this.s, fac = s.type === T.glass || s.type === T.masonry || s.type === T.led; let cx = 0, cz = 0; pts.forEach(p => { cx += p[0] / pts.length; cz += p[1] / pts.length; });
    const f = k => typeof sc === 'function' ? sc(k) : 1 + (sc - 1) * k;
    const P = (i, k) => { const p = pts[i % pts.length], q = f(k), t = tw * k, X = (p[0] - cx) * q, Z = (p[1] - cz) * q; return [cx + X * Math.cos(t) - Z * Math.sin(t), y0 + (y1 - y0) * k, cz + X * Math.sin(t) + Z * Math.cos(t)]; };
    for (let j = 0; j < steps; j++) { let u = 0; for (let i = 0; i < pts.length; i++) {
      const k0 = j / steps, k1 = (j + 1) / steps, L = Math.hypot(pts[i][0] - pts[(i + 1) % pts.length][0], pts[i][1] - pts[(i + 1) % pts.length][1]), c = fac ? Math.max(1, Math.round(L / s.cw)) : 1, r = fac ? (y1 - y0) / s.ch : 1;
      this.quad(P(i, k0), P(i + 1, k0), P(i + 1, k1), P(i, k1), [u, k0 * r, u + c, k1 * r], [cx, y0 + (y1 - y0) * (k0 + k1) / 2, cz]); u += c; } }
    const cap = () => { for (let i = 1; i < pts.length - 1; i++) this.tri(P(0, 1), P(i, 1), P(i + 1, 1), [cx, y0 - 1e4, cz]); };
    if (fac || top) this.with(top || { col: s.col.map(v => v * .55), type: T.plain, em: 0 }, cap); else cap(); return this;
  }
  /** Turns a profile of [radius, y] around the vertical axis. */
  lathe(x, z, prof, seg = 24, { flat = false, sx = 1, sz = 1, turn = 0, a0 = 0, a1 = Math.PI * 2 } = {}) {
    const s = this.s, fac = s.type === T.glass || s.type === T.masonry || s.type === T.led; let vv = 0;
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], len = Math.hypot(r1 - r0, y1 - y0) || 1e-6;
      const nrm = (i, e) => { const pr = q => { const A = prof[Math.max(0, q)], B = prof[Math.min(prof.length - 1, q + 1)]; const l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1e-6; return [(B[1] - A[1]) / l, -(B[0] - A[0]) / l]; };
        const own = [(y1 - y0) / len, -(r1 - r0) / len]; const o = pr(e ? j + 1 : j - 1); const near = (e ? j + 1 < prof.length - 1 : j > 0) && own[0] * o[0] + own[1] * o[1] > .75 && !flat; const q = near ? [own[0] + o[0], own[1] + o[1]] : own; return norm([Math.cos(i) * q[0] / sx, q[1], Math.sin(i) * q[0] / sz]); };
      const rv = fac ? len / s.ch : 1;
      for (let i = 0; i < seg; i++) {
        const A = turn + a0 + (a1 - a0) * i / seg, B = turn + a0 + (a1 - a0) * (i + 1) / seg, mid = (A + B) / 2;
        const q = (r, a, y) => [x + Math.cos(a) * r * sx, y, z + Math.sin(a) * r * sz], cu = fac ? Math.max(1, Math.round(2 * Math.PI * Math.max(r0, r1) / seg / s.cw)) : 1;
        const n = (a, e) => nrm(flat ? mid : a, e);
        const a = q(r0, B, y0), b = q(r0, A, y0), c = q(r1, A, y1), d = q(r1, B, y1);
        this.v(a, n(B, 0), i * cu, vv); this.v(b, n(A, 0), (i + 1) * cu, vv); this.v(c, n(A, 1), (i + 1) * cu, vv + rv); this.v(a, n(B, 0), i * cu, vv); this.v(c, n(A, 1), (i + 1) * cu, vv + rv); this.v(d, n(B, 1), i * cu, vv + rv);
      } vv += rv;
    } return this;
  }
  cyl(x, y, z, r, h, seg = 12, r1 = r) { this.lathe(x, z, [[r, y], [r1, y + h]], seg); if (r1 > .05) this.lathe(x, z, [[r1, y + h], [0, y + h]], seg); return this; }
  cone(x, y, z, r, h, seg = 12, flat = seg < 9) { return this.lathe(x, z, [[r, y], [0.001, y + h]], seg, { flat, turn: flat ? Math.PI / seg : 0 }); }
  ball(x, y, z, r, seg = 16, sy = 1) { const p = []; const n = Math.max(6, seg >> 1); for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI * i / n; p.push([Math.max(1e-4, Math.cos(a) * r), y + Math.sin(a) * r * sy]); } return this.lathe(x, z, p, seg); }
  dome(x, y, z, r, h, seg = 24, pow = 1) { const p = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; p.push([Math.max(1e-4, Math.pow(Math.cos(a), pow) * r), y + Math.sin(a) * h]); } return this.lathe(x, z, p, seg); }
  /** A square-section bar between two points. */
  bar(a, b, r = .3, r2 = r) {
    const d = norm(sub(b, a)), up = Math.abs(d[1]) > .95 ? [1, 0, 0] : [0, 1, 0], s = norm(cross(d, up)), t = cross(s, d), k = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const P = (o, q, i) => o.map((v, j) => v + (s[j] * k[i][0] + t[j] * k[i][1]) * q), mid = a.map((v, i) => (v + b[i]) / 2);
    for (let i = 0; i < 4; i++) this.quad(P(a, r, i), P(a, r, (i + 1) % 4), P(b, r2, (i + 1) % 4), P(b, r2, i), [0, 0, 1, 1], mid); return this;
  }
  path(pts, r) { for (let i = 0; i < pts.length - 1; i++) this.bar(pts[i], pts[i + 1], r); return this; }
  /** A ring in the x-y plane. */
  ring(x, y, z, R, r, seg = 64) { for (let i = 0; i < seg; i++) { const a = i / seg * Math.PI * 2, b = (i + 1) / seg * Math.PI * 2; this.bar([x + Math.cos(a) * R, y + Math.sin(a) * R, z], [x + Math.cos(b) * R, y + Math.sin(b) * R, z], r); } return this; }
  /** Pitched roof with its ridge along x; `inset` > 0 hips the ends. */
  roof(x, y, z, w, h, d, inset = 0, over = .5) {
    const X = w / 2 + over, Z = d / 2 + over, R = Math.max(0, w / 2 + over - inset), c = [x, y, z];
    const A = [x - X, y, z + Z], B = [x + X, y, z + Z], C = [x + X, y, z - Z], D = [x - X, y, z - Z], E = [x - R, y + h, z], F = [x + R, y + h, z];
    this.quad(A, B, F, E, [0, 0, 1, 1], c); this.quad(C, D, E, F, [0, 0, 1, 1], c); this.tri(B, C, F, c); this.tri(D, A, E, c); return this;
  }
  /** A lit window with its glazing bars, set in the wall facing +z. */
  window(x, y, z, w, h, { em = .8, col = [1, .56, .20], frame = '#3a3630', nx = 1, ny = 3, arch = true, seed = .3 } = {}) {
    this.with({ type: T.lamp, em, col, seed, lit: 0, flood: 0 }, () => { this.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], [0, 0, 1, 1], null, [0, 0, 1]); if (arch) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI, b = (i + 1) / 8 * Math.PI, q = t => [x + Math.cos(t) * w / 2, y + h + Math.sin(t) * w / 2, z]; const n = [0, 0, 1]; this.v([x, y + h, z], n); this.v(q(a), n); this.v(q(b), n); } });
    this.with({ type: T.plain, col: frame, em: 0, flood: .2 }, () => { const t = Math.min(.14, w * .05); for (let i = 1; i <= nx; i++) this.box(x - w / 2 + w * i / (nx + 1), y, z + .06, t, h + (arch ? w * .42 : 0), .1); for (let i = 1; i <= ny; i++) this.box(x, y + h * i / (ny + (arch ? 0 : 1)), z + .06, w, t, .1); }); return this;
  }
  data() { return this.a.slice(0, this.n * 16); }
}
