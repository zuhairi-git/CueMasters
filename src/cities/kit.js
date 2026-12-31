// Parts every city is assembled from: houses, towers, lamps, trees, boats and the cue hall on the waterfront.
import { Mesh, T, rng, hex } from './mesh.js';
export { Mesh, T, rng, hex };

export class Kit {
  constructor(seed = 1, linear = true) { this.m = new Mesh(linear); this.glow = new Mesh(linear); this.sprites = []; this.lights = []; this.r = rng(seed); }
  pick(a) { return a[Math.floor(this.r() * a.length)]; }
  range(a, b) { return a + (b - a) * this.r(); }
  sprite(x, y, z, s, c, k = 0) { this.sprites.push(x, y, z, s, c[0], c[1], c[2], k); }
  light(x, z, r, power, c) { this.lights.push([x, z, r, power, c]); }

  /** A lamp post: the post, its halo and the pool of light under it. */
  lamp(x, y, z, { h = 6, c = [1, .54, .19], power = 1.1, r = 17, halo = 2.6, arms = 1, post = '#1a1d22', glow = 1.7 } = {}) {
    const m = this.m; m.paint(post, T.metal, { em: 0 }); m.cyl(x, y, z, .16, h, 5, .1); m.cyl(x, y, z, .4, .9, 6, .22);
    m.p({ type: T.lamp, em: 3.2, col: c, seed: this.r() });
    if (arms === 1) { m.ball(x, y + h + .3, z, .42, 8); this.sprite(x, y + h + .3, z, halo, c.map(v => v * glow)); }
    else for (let i = 0; i < arms; i++) { const a = i / arms * 6.283, X = x + Math.cos(a) * .95, Z = z + Math.sin(a) * .95; m.ball(X, y + h - .2, Z, .34, 8); this.sprite(X, y + h - .2, Z, halo * .8, c.map(v => v * glow * .7)); }
    this.light(x, z, r, power, c);
  }

  /** A town house: shopfronts, floors of windows, cornices, a real roof with chimneys and dormers. */
  house(x, y, z, w, d, h, { wall, roof = '#3a3f45', ry = 0, lit = .42, kind = 'hip', shop = 1, trim = null, flood = 0, chimneys = 2, dormers = true } = {}) {
    const m = this.m, s = this.r(); m.at(x, y, z, () => {
      m.paint(wall, T.masonry, { seed: s, lit, em: shop, cw: 3.1, ch: 3.7, flood }); m.box(0, 0, 0, w, h, d);
      const W = typeof wall === 'string' ? hex(wall, m.linear) : wall, tr = trim || W.map(v => Math.min(1, v * 1.22 + .03));
      m.paint(tr, T.stone, { flood }); m.box(0, h - .25, 0, w + .9, .7, d + .9); m.box(0, 3.9, 0, w + .45, .35, d + .45);
      if (h > 16) m.box(0, h - 4.1, 0, w + .4, .28, d + .4);
      m.paint(roof, T.plain); const rh = kind === 'mansard' ? 4.2 : Math.min(7.5, Math.min(w, d) * (kind === 'steep' ? .62 : .34));
      if (kind === 'mansard') { m.prism([[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]], h + .4, h + .4 + rh, .84); }
      else if (w >= d) m.roof(0, h + .4, 0, w, rh, d, kind === 'gable' ? 0 : d * .42); else m.at(0, 0, 0, () => m.roof(0, h + .4, 0, d, rh, w, kind === 'gable' ? 0 : w * .42), Math.PI / 2);
      if (dormers && (kind === 'mansard' || kind === 'steep' || this.r() < .5)) { const n = Math.floor(w / 5.5); for (let i = 0; i < n; i++) { const X = (i - (n - 1) / 2) * 5.4; m.paint(tr, T.plain); m.box(X, h + .8, d / 2 - (kind === 'mansard' ? 1 : d * .16), 1.9, 2.1, 2.4, { col: hex(roof, m.linear) }); m.p({ type: T.lamp, em: this.r() < .55 ? 1.7 : .05, col: [1, .66, .34], seed: this.r() }); m.box(X, h + 1.15, d / 2 - (kind === 'mansard' ? 1 : d * .16) + 1.21, 1.05, 1.3, .06); } }
      m.paint(W.map(v => v * .6), T.plain); for (let i = 0; i < chimneys; i++) m.box(this.range(-w * .38, w * .38), h + rh * .35, this.range(-d * .2, d * .2), 1.3, rh * .65 + 2.1, 1.1);
    }, ry);
  }

  /** A modern tower. `style`: glass, led, slab. */
  tower(x, y, z, w, d, h, { col = '#1c2836', lit = .4, ry = 0, style = 'glass', set = 0, crown = null, em = 1, mast = false, seed = this.r(), cw = 1.6, ch = 2.9 } = {}) {
    const m = this.m; m.at(x, y, z, () => {
      m.paint(col, style === 'led' ? T.led : T.glass, { seed, lit, em, cw, ch }); let Y = 0, a = w, b = d; const steps = set || 1;
      for (let i = 0; i < steps; i++) { const q = i === steps - 1 ? h - Y : h * (.5 / Math.pow(1.5, i)); m.box(0, Y, 0, a, q, b); Y += q; a *= .8; b *= .8; }
      a /= .8; b /= .8; m.paint('#20262e', T.plain); m.box(0, Y, 0, a * .5, 3.2, b * .5); m.box(a * .2, Y, b * .14, a * .18, 5, b * .2);
      if (crown) { m.p({ type: T.lamp, em: 2.2, col: crown, lit: 0, seed }); m.box(0, Y - .5, 0, a + .5, .8, b + .5); }
      if (mast) { m.paint('#39404a', T.metal); m.cyl(0, Y, 0, .7, h * .2, 6, .12); m.p({ type: T.lamp, em: 5, col: [1, .12, .08], lit: 1.4 }); m.ball(0, Y + h * .2, 0, .6, 6); this.sprite(x, y + Y + h * .2, z, 3.2, [1.4, .15, .1]); }
    }, ry);
  }

  /** A bare winter tree or a round-headed summer one, with or without fairy lights. */
  tree(x, y, z, { h = 8, leaf = null, lights = 0, c = [1, .66, .3], trunk = '#2a211b' } = {}) {
    const m = this.m, s = this.r(); m.paint(trunk, T.plain); m.cyl(x, y, z, .28, h * .45, 5, .18);
    if (leaf) { for (let i = 0; i < 5; i++) { const a = i * 2.4 + s * 6, q = i ? h * .17 : 0; m.paint(leaf, T.leaf, { seed: s }); m.ball(x + Math.cos(a) * q, y + h * (.58 + .09 * (i % 3)), z + Math.sin(a) * q, h * (.25 - .02 * i), 8, .92); } }
    else for (let i = 0; i < 9; i++) { const a = i * 2.39996 + s * 6, e = .75 + .5 * this.r(), L = h * (.32 + .2 * this.r()), b = [x, y + h * (.36 + .03 * i), z], t = [x + Math.cos(a) * L * Math.cos(e), b[1] + Math.sin(e) * L, z + Math.sin(a) * L * Math.cos(e)]; m.paint(trunk, T.plain); m.bar(b, t, .11, .04); for (let j = 0; j < 2; j++) { const g = a + (j ? .7 : -.7); m.bar(t, [t[0] + Math.cos(g) * L * .35, t[1] + L * .3, t[2] + Math.sin(g) * L * .35], .05, .02); } }
    for (let i = 0; i < lights; i++) { const a = i * 2.39996 + s, k = (i + .5) / lights, q = h * .34 * Math.sin(Math.PI * (.2 + .75 * k)); this.sprite(x + Math.cos(a) * q, y + h * (.36 + .58 * k), z + Math.sin(a) * q, .55, c.map(v => v * 2.4)); }
    if (lights) this.light(x, z, 9, .5, c);
  }

  /** The hall you are about to play in: a glass pavilion with the city's cloth glowing inside. */
  hall(x, y, z, { cloth = '#199d85', ry = 0, s = 1, frame = '#14181c', warm = [1, .64, .3] } = {}) {
    const m = this.m, K = hex(cloth, m.linear); m.at(x, y, z, () => {
      m.paint(frame, T.metal); m.box(0, 0, 0, 30, .7, 15); m.box(0, 8.3, 0, 32, .7, 17); m.box(0, 9, 0, 26, .5, 12);
      for (let i = 0; i <= 8; i++) for (const Z of [-7, 7]) m.box(-14.4 + i * 3.6, .7, Z, .28, 7.6, .28); for (const X of [-14.6, 14.6]) for (const Z of [-3.5, 0, 3.5]) m.box(X, .7, Z, .28, 7.6, .28);
      m.p({ type: T.lamp, em: .55, col: warm, seed: .2, lit: 0 }); m.box(0, .75, -6.6, 28.6, 7.4, .2); m.p({ em: .16 }); m.box(0, 8.1, 0, 28.6, .12, 13.4);
      m.paint('#2b1a10', T.plain); m.box(0, .72, 0, 28.8, .08, 13.6);
      for (const X of [-8.4, 0, 8.4]) { m.paint('#3b2213', T.plain, { flood: .5 }); m.box(X, 1.5, 1.2, 6.8, .75, 3.9); for (const a of [-2.8, 2.8]) for (const b of [-1.4, 1.4]) m.box(X + a, .75, 1.2 + b, .45, .9, .45); m.p({ type: T.cloth, em: 2.6, col: K, flood: 0 }); m.box(X, 2.1, 1.2, 6, .2, 3.1); m.p({ type: T.lamp, em: 7, col: [1, .8, .5] }); m.box(X, 5.1, 1.2, 3.6, .22, .5); }
      m.p({ type: T.lamp, em: 2.6, col: K.map(v => v * 1.2 + .05) }); m.box(0, 9.05, 8.45, 32, .28, .12); m.box(0, .5, 7.6, 30, .16, .1);
      m.paint(frame, T.metal); m.cyl(0, 9.4, 4, .22, 3.2, 6); m.at(0, 15.2, 4, () => { m.paint('#0a0a0c', T.metal, { em: 0 }); m.ball(0, 0, 0, 2.9, 24); m.p({ type: T.lamp, em: 2.6, col: [1, .97, .9] }); m.at(0, 0, 2.35, () => m.lathe(0, 0, [[1.45, 0], [0, .32]], 24), 0, 1, 0, Math.PI / 2); m.p({ em: 0, type: T.plain, col: [.01, .01, .01] }); for (const Y of [-.42, .46]) m.ring(0, Y, 2.78, Y < 0 ? .46 : .38, .13, 18); });
    }, ry, s);
    this.light(x, z + 12 * s, 34 * s, .7, warm); this.light(x, z + 9 * s, 20 * s, 1.1, K.map(v => v * 2)); this.sprite(x, y + 4 * s, z + 5 * s, 20 * s, [warm[0] * .16, warm[1] * .16, warm[2] * .16], 2);
  }
  /** A palm: ringed trunk, arching fronds. */
  palm(x, y, z, h, lean = 1, { leaf = '#2f5a34', trunk = '#6b5138', flood = 0, n = 13 } = {}) {
    const m = this.m, turn = this.r() * 6; let p = [x, y, z]; m.paint(trunk, T.plain, { flood }); for (let i = 1; i <= 6; i++) { const q = i / 6, o = [x + lean * h * .16 * q * q, y + h * q, z]; m.bar(p, o, h * .022 * (1.5 - q * .6)); p = o; }
    m.paint(leaf, T.plain, { flood }); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + turn, c = Math.cos(a), s = Math.sin(a), L = h * (.36 + .1 * this.r()), up = .2 + .35 * this.r(); let o = p, w0 = .12; for (let j = 1; j <= 5; j++) { const q = j / 5, e = [p[0] + c * L * q, p[1] + L * (up * Math.sin(q * 2.4) - .62 * q * q * q), p[2] + s * L * q], w = h * .055 * Math.sin(Math.PI * Math.min(.97, q * .85 + .12)); for (const f of [-1, 1]) m.quad([o[0], o[1], o[2]], [e[0], e[1], e[2]], [e[0] - s * w * f, e[1] - w * .7, e[2] + c * w * f], [o[0] - s * w0 * f, o[1] - w0 * .7, o[2] + c * w0 * f], [0, 0, 1, 1], null, [c * .25, .9, s * .25]); o = e; w0 = w; } }
  }
  /** Someone out for the evening, with or without an umbrella. */
  person(x, y, z, { coat = '#1c2028', brolly = null, s = 1 } = {}) {
    const m = this.m; m.at(x, y, z, () => { m.paint(coat, T.plain); m.cyl(0, 0, 0, .42, 1.5, 7, .3); m.paint('#b58a6c', T.plain); m.ball(0, 1.78, 0, .24, 8); if (brolly) { m.paint('#15171c', T.plain); m.cyl(.25, 1, 0, .035, 1.7, 4); m.paint(brolly, T.plain, { em: .05 }); m.lathe(.25, 0, [[1.25, 2.3], [.8, 2.68], [.03, 2.9]], 10); } }, this.r() * 6, s);
  }
  done(o) { return { mesh: this.m, glow: this.glow, sprites: this.sprites, lights: this.lights, ...o }; }
}

/** A row of house plots that fills a street, leaving `gaps` ([from, to]) clear. */
export function street(k, x0, x1, z, y, make, { min = 11, max = 21, gaps = [] } = {}) {
  let x = x0; while (x < x1) { const w = k.range(min, max); const c = x + w / 2; if (!gaps.some(g => c + w / 2 > g[0] && c - w / 2 < g[1])) make(c, z, w - .15, y); x += w; }
}
export function boat(col, { L = 20, cabin = 1, light = [1, .72, .4], strips = null, hull = '#16232e', masts = 0 } = {}) {
  const m = new Mesh(); const B = L * .13; const half = [[-L / 2, -B], [L * .2, -B], [L * .42, -B * .55], [L / 2, 0], [L * .42, B * .55], [L * .2, B], [-L / 2, B]].reverse();
  m.paint(hull, T.metal); m.prism(half, -.6, 1.5 + L * .02, 1.08); m.paint(col, T.stone, { flood: .35 }); m.prism(half, 1.5 + L * .02, 1.9 + L * .03, 1.02);
  let y = 1.9 + L * .03, l = L * .6; for (let i = 0; i < cabin; i++) { m.paint(col, T.masonry, { em: 0, lit: .92, cw: 1.5, ch: 2.4, seed: .3 + i * .1, flood: .3 }); m.box(-L * .08 - i * L * .02, y, 0, l, 2.4, B * (1.7 - i * .25)); y += 2.4; m.paint(col, T.stone, { flood: .4 }); m.box(-L * .08 - i * L * .02, y, 0, l + .8, .22, B * (1.8 - i * .25)); y += .22; l *= .72; }
  if (strips) for (const [Y, c, e] of strips) { m.p({ type: T.lamp, em: e, col: c, lit: 0 }); for (const Z of [-1, 1]) m.box(-L * .1, Y, Z * B * 1.03, L * .76, .22, .12); }
  m.paint('#2c3238', T.metal); m.cyl(-L * .05, y, 0, .12, L * .16, 5, .05); m.p({ type: T.lamp, em: 6, col: light }); m.ball(-L * .05, y + L * .16, 0, .28, 6); m.box(L * .4, 2.3 + L * .03, 0, .4, .4, .5);
  if (masts) { m.paint('#3a2c20', T.plain); for (let i = 0; i < masts; i++) { const X = L * (.26 - .3 * i), h = L * (.75 - .08 * Math.abs(i - 1)); m.cyl(X, 2, 0, .26, h, 6, .1); for (const q of [.42, .66, .85]) m.bar([X, 2 + h * q, -h * (.24 - q * .12)], [X, 2 + h * q, h * (.24 - q * .12)], .1); m.p({ type: T.lamp, em: 3.4, col: [1, .7, .34] }); for (let j = 0; j < 12; j++) { const q = j / 11; m.ball(X + L * .28 * q, 2 + h * (1 - q * .93), 0, .14, 5); m.ball(X, 2 + h * (1 - q), h * .15 * q, .12, 5); } m.paint('#3a2c20', T.plain); } }
  return m;
}

/** A row of evenly spaced columns between two points. `make(x, z)` draws one. */
export const row = (n, x0, x1, make) => { for (let i = 0; i < n; i++) make(n < 2 ? (x0 + x1) / 2 : x0 + (x1 - x0) * i / (n - 1), i); };
/** A classical column: base, tapered shaft, capital. */
export function column(m, x, y, z, h, r, seg = 12) { m.lathe(x, z, [[r * 1.35, y], [r * 1.35, y + h * .03], [r, y + h * .05], [r * .84, y + h * .93], [r * 1.25, y + h * .97], [r * 1.25, y + h]], seg); }
/** A cloth-roofed parasol or a market stall. */
export function parasol(k, x, y, z, col, r = 2.6, h = 3.2, glow = .2) { const m = k.m; m.paint('#4a3b2c', T.plain); m.cyl(x, y, z, .09, h, 5); m.paint(col, T.plain, { em: glow }); m.lathe(x, z, [[r, y + h * .82], [.1, y + h * 1.12]], 8, { flat: true }); m.paint('#3a2a1c', T.plain); m.cyl(x + .9, y, z + .9, .7, 1, 8); }
/** A flat star of `n` points in the x-y plane. */
export function star(m, x, y, z, R, r, n = 5, d = .4, a0 = Math.PI / 2) { const P = i => { const a = a0 + i * Math.PI / n, q = i % 2 ? r : R; return [x + Math.cos(a) * q, y + Math.sin(a) * q, z]; }; for (let i = 0; i < n * 2; i++) { m.tri([x, y, z + d], P(i), P(i + 1), [x, y, z - 9]); m.tri([x, y, z - d], P(i), P(i + 1), [x, y, z + 9]); } }
