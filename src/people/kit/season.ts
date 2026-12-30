// Clothes for the weather: what the outfits of the shop need besides the wardrobe of the club.
import type { Cloth, Point } from '../types';
import type { Wearer } from './fabric';
import type { Under } from './clothes';
import type { Print } from './lower';
import { abs, sin, cos, max, floor, mix, step, unit, front, slopeAt, smooth, roll, lin, detail } from '../engine/clay';
import { RAD, dim, fleece, ribbed, shade, slick, stuff } from './fabric';
import { P0, beneath, cuffs, neckRows, neckband, rail, shorten, top } from './clothes';
import { column, girth } from '../engine/whole';
import { printed } from './lower';

/** A cloth with a pattern over what it already is. */
const over = (m: Cloth, print: Print | undefined, ink: string): Cloth => {
  const p = printed(print, ink); return p ? { ...m, paint: (s, col) => { m.paint(s, col); p(s, col, m.c); } } : m;
};
/** Lays a pattern on everything a part puts on the body in the colour `c`. */
const patterned = (F: Wearer, c: string, print: Print | undefined, ink: string): Wearer => {
  const own = String(lin(c)); return { ...F, add: (m, mat) => F.add(m, print && mat.paint && String(mat.c) === own ? over(mat as Cloth, print, ink) : mat) };
};

/** A T-shirt: short sleeves, a band round the neck. */
function tshirt(F: Wearer, { c = '#f1ebe4', print, ink = shade(c, .7), trim = c, long = .43 }: { c?: string; print?: Print; ink?: string; trim?: string; long?: number } = {}) {
  const cut = F.y - long, G = patterned(F, c, print, ink); shorten(cut);
  const T = top(G, c, { t: .02, loose: .45, hole: (x, h) => F.sleeve(x, h) > -.03 && h < cut + .25 * (abs(x) - F.w) && !(detail.whole && h < cut - .12) });
  F.t = F.inner = .02; neckband(F, T, trim, { h: .023, d: .014 }); cuffs(F, T, trim, cut, { h: .026, d: .016 }); return T;
}
/** A quilted jacket, filled and warm: rolls all the way round, a high collar, a zip. */
function puffer(F: Wearer, { c = '#c2395a', lining = shade(c, .7), under = '#efe6cf', each = .15, gilet }: { c?: string; lining?: string; under?: Under; each?: number; gilet?: string } = {}) {
  const { w, N, n } = F, t = .075, A = lin(gilet ?? c); beneath(F, under, 'tee', { reach: N + .05, low: -.015 });
  const roll3 = (y: number) => { const v = (y - F.y) / each, u = v - floor(v); return .034 * Math.pow(max(0, sin(u * Math.PI)), .55) - .02; };
  F.shell({ t, neck: n + .13, gap: [[-.6, -.05], [.0, -.03], [-.02, .004], [.1, N * .95], [.3, N]], relief: (_, y) => roll3(y) }, stuff(c, {
    ...slick, gloss: .16, over: (s, col) => {
      const v = (s.y - F.y) / each, u = v - floor(v); if (gilet) { const k = step(-.004, .004, F.armhole(s.x, s.y)); for (let j = 0; j < 3; j++) col[j] = mix(col[j], A[j], k); }
      dim(col, 1 - .3 * (step(.06, 0, u) + step(.94, 1, u)));
    }
  }));
  F.lay3(F.off(t), [
    [P0(F, t, .006, -.06), P0(F, t, .06, -.075), .05, 1], [P0(F, t, .02, .02), P0(F, t, .12, -.01), .06, 1],
    ...neckRows(F, .1, .075, [[30, .13, .02, .06], [50, .2, .06, .06], [80, .27, .1, .05], [120, .3, .12, .045], [180, .32, .13, .045]])
  ], stuff(shade(c, 1.06), { ...slick, gloss: .16 }), { slack: .09, calm: 14, lift: .007, plump: true });
  F.strip(F.off(t + .03), [[0, -.62], [0, -.3], [.0, .0]], .011, .012, stuff(lining, { gloss: .3, power: 30 }));
}
/** Oilskin with a hood, for rain: shut with toggles, pale tape along its front. */
const raincoat = (F: Wearer, { c = '#e8b21e', lining = shade(c, .72), under = '#efe6cf' }: { c?: string; lining?: string; under?: Under } = {}) => shiny(F, .34, () =>
  rail.nightshift(F, { c, lining, edge: shade(c, 1.25), under, button: stuff(shade(c, .55), { gloss: .4, power: 30 }), snaps: [-.14, -.32, -.5] }));
/** What is put on by `make` shines like oilskin. */
function shiny(F: Wearer, gloss: number, make: () => void) { const { add } = F; F.add = (m, mat) => add(m, mat.gloss === .03 ? { ...mat, gloss, power: 18, rim: 1.1 } : mat); try { make(); } finally { F.add = add; } }
/** A long padded coat, its hood edged with fleece. */
function parka(F: Wearer, { c = '#5f7430', fur = '#efe2c6', under = '#efe6cf' }: { c?: string; fur?: string; under?: Under } = {}) {
  const { add } = F, pile = fleece(fur, .034), lined = String(lin(fur));
  F.add = (m, mat) => add(m, String(mat.c) === lined ? { ...pile, twoSided: mat.twoSided } : mat);
  try { rail.nightshift(F, { c, lining: fur, edge: fur, under }); } finally { F.add = add; }
}
/** A knitted cardigan, open, ribbed bands down both fronts. */
function cardigan(F: Wearer, { c = '#8a5f7a', band = shade(c, .82), under = '#efe6cf', button = '#f3e3c0' }: { c?: string; band?: string; under?: Under; button?: string } = {}) {
  const { w, N } = F, t = .044, g = .17 * w, rib = ribbed(90, .16); beneath(F, under, 'tee', { reach: N + .1 });
  F.shell({ t, gap: [[-.6, g], [-.36, g * .95], [-.1, g * 1.05], [.16, N], [.3, N]], soft: .036 }, stuff(c, { seam: w - .07, over: rib }));
  const line = stuff(band, { over: rib });
  for (const q of [-1, 1]) F.strip(F.off(t), [[q * (g + .028), -.62], [q * (g + .028), -.36], [q * (g + .034), -.1], [q * (N * .82 + .02), .06], [q * (N + .028), .17]], .036, .02, line);
  for (const dy of [-.2, -.36, -.52]) F.stud(F.off(t + .012), g + .03, dy, .019, stuff(button, { gloss: .4, power: 30 }));
}
/** A trench coat: crossed over, broad lapels, a belt of the same cloth. */
function trench(F: Wearer, { c = '#c9a876', under = { shirt: '#f3ece2', tie: { c: '#7a2338' } } }: { c?: string; under?: Under } = {}) {
  rail.lounge(F, { c, lapel: shade(c, 1.08), under, button: stuff('#5a3a26', { gloss: .4, power: 30 }) });
  if (detail.whole) sash(F, shade(c, .9), -1.28);
}
/** A belt of cloth round a coat, tied in front. */
function sash(F: Wearer, c: string, y: number) {
  const W = detail.whole!, g = girth(F.S, W), a0 = g.x(y) + .068, b0 = g.z(y) + .068, mat = stuff(c), body = column(F.S, W, () => -9, 0), z = front((x, h, d) => body(x, h, d) - .06), pts: Point[] = [];
  for (let i = 0; i < 26; i++) { const a = (180 + i * 360 / 26) * RAD; pts.push([sin(a) * a0, y, -.03 + cos(a) * b0, .05, .016]); }
  F.add(roll(pts, { out: p => unit([p[0], 0, p[2] + .03]), closed: true, n: 3, round: 12, square: 4 }), mat);
  for (const [x, l] of [[-.05, .3], [.06, .24]]) F.add(roll([0, .5, 1].map(u => { const X = x * (1 + u), Y = y - u * l; return [X, Y, z(X, Y) + .02, .04, .012]; }), { out: () => [0, 0, 1], n: 4, round: 12, square: 4 }), mat);
}
/** A scarf wound once round the neck, one end hanging down in front. */
function scarf(F: Wearer, { c = '#b8323e', stripe, side = 1, long = .62 }: { c?: string; stripe?: string; side?: number; long?: number } = {}) {
  const f = F.off(F.t + .01), z = front(f), S = stripe ? lin(stripe) : null, n = 20, ribs = ribbed(80, .14);
  const wool = stuff(c, { over: (s, col, own) => { ribs(s, col, own); if (S && s.v !== undefined) { const u = s.v * 9, k = step(.3, .24, abs(u - floor(u) - .5)); for (let j = 0; j < 3; j++) col[j] = mix(col[j], S[j], k * .9); } } });
  const loop = (up: number, fat: number, tilt: number) => F.add(roll([...Array(n)].map((_, i) => {
    const a = 180 + i * 360 / n, q = ((a % 360) + 360) % 360, m = q > 180 ? 360 - q : q, p = F.beside(m, F.side + up - .07 * cos(m * RAD) + tilt * sin(q * RAD), F.t + .035);
    return [q > 180 ? -p[0] : p[0], p[1], p[2], .078, fat];
  }), { out: p => unit([p[0], .25, p[2] + .11]), closed: true, n: 4, round: 20, square: 2.3 }), wool);
  loop(-.05, .062, .015); loop(.035, .056, -.02);
  const x = side * .13, y0 = F.y + .1, K = smooth([0, .25, .6, 1].map(u => { const h = y0 - u * long, X = x + side * .03 * u; return [X, h, max(z(X, h), F.top(X, max(-.98, h))) + .03, .085, .022]; }), 4);
  F.add(roll(K, { out: p => { const s = slopeAt(f, p, .04); return unit([s[0], 0, max(.4, s[2])]); }, n: 1, round: 18, square: 3.6, blunt: .2 }), wool);
  const e = K[K.length - 1]; for (let i = 0; i < 6; i++) { const X = e[0] - .066 + i * .0264; F.add(roll([[X, e[1] + .01, e[2], .011, .009], [X, e[1] - .06, e[2], .009, .008]], { n: 3, round: 8 }), wool); }
}
export const season = { top: { tshirt }, coat: { puffer, raincoat, parka, cardigan, trench }, with: { scarf } };
