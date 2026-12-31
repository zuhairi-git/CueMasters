// What the Neon Arcade cities share: five sign colours and the lit-edged towers.
import { T } from './kit.js';
export const CY = [.10, .72, .95], PK = [1, .16, .52], AM = [1, .52, .12], VI = [.42, .24, 1], GR = [.16, 1, .48];

/** A tower with lit edges, an arcade at street level and signs hanging over the avenue on its `face` side. */
export function neonTower(k, x, z, w, d, h, c, face) {
  const m = k.m, s = k.r(); m.at(x, 0, z, () => {
    m.paint(k.pick(['#141a2c', '#1a1628', '#10202a', '#1c1a30']), T.glass, { seed: s, lit: k.range(.12, .34), em: .8, cw: 1.7, ch: 3.2 }); m.box(0, 0, 0, w, h * .66, d); m.box(0, h * .66, 0, w * .78, h * .34, d * .78);
    m.p({ type: T.lamp, em: 2, col: c, lit: 0, seed: s }); const X = w / 2 + .1, Z = d / 2 + .1; for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * X, 6, b * Z, .28, h * .66 - 6, .28); m.box(0, h * .66, 0, w + .7, .4, d + .7); m.p({ em: 1.5, col: k.pick([CY, PK, VI, AM]) }); m.box(0, h, 0, w * .78 + .6, .45, d * .78 + .6);
    for (let i = 1; i < 4; i++) if (k.r() < .6) m.box(0, h * .66 * i / 4, 0, w + .5, .22, d + .5);
    // Street level: arcades and awnings.
    m.p({ em: 1.0, col: k.pick([AM, PK, CY, GR]) }); m.box(-face * (w / 2 + .15), .3, 0, .2, 4.2, d * .86); m.paint('#0c0d14', T.metal); for (let i = -3; i <= 3; i++) m.box(-face * (w / 2 + .3), 0, i * d * .13, .3, 5, .5); m.box(-face * (w / 2 + 1.6), 5.1, 0, 3.4, .35, d * .94); m.p({ type: T.lamp, em: 2.2, col: c }); m.box(-face * (w / 2 + 3.3), 5.05, 0, .16, .45, d * .94);
    // Signs that hang over the avenue.
    for (let i = 0; i < 3; i++) { if (k.r() < .3) continue; const q = k.pick([CY, PK, AM, VI, GR]), H = k.range(9, 24), Y = k.range(9, h * .5), Zs = k.range(-d * .4, d * .4), W = k.range(2.6, 4.4); m.paint('#08090f', T.metal); m.box(-face * (w / 2 + W / 2 + .7), Y - .4, Zs, W + .6, H + .8, .7); m.p({ type: T.sign, em: 2.6, col: q, seed: k.r(), cw: W, ch: W * 1.05 }); m.box(-face * (w / 2 + W / 2 + .7), Y, Zs, W, H, .82); m.p({ type: T.lamp, em: 2, col: q }); for (const a of [-1, 1]) m.box(-face * (w / 2 + W / 2 + .7) + a * (W / 2 + .3), Y - .3, Zs, .16, H + .6, .9); }
    if (k.r() < .55) { const W = d * .72, H = k.range(12, 22), Y = h * .32; m.paint('#0b0b14', T.led, { seed: k.r(), em: 1.05, cw: .8, ch: .8 }); m.box(-face * (w / 2 + .5), Y, 0, .5, H, W); m.p({ type: T.lamp, em: 1.8, col: CY }); for (const Yy of [Y, Y + H]) m.box(-face * (w / 2 + .6), Yy - .1, 0, .5, .25, W + .4); }
    m.paint('#1b1e2a', T.metal); m.box(w * .1, h, 0, w * .3, 4, d * .3); m.cyl(-w * .2, h, 0, .2, 13, 5, .06); m.p({ type: T.lamp, em: 5, col: [1, .12, .1], lit: 1.2 }); m.ball(-w * .2, h + 13, 0, .4, 6);
  });
  k.light(x - face * (w / 2 + 5), z, 24, .75, c); k.sprite(x - w * .2, h + 13, z, 2.6, [1.4, .15, .12]);
}
/** Draws a glowing outline through points; `close` joins the ends. */
export const tube = (m, c, pts, r = .3, em = 2, lit = 0) => { m.p({ type: T.lamp, em, col: c, lit, flood: 0 }); for (let i = 0; i < pts.length - 1; i++) m.bar(pts[i], pts[i + 1], r); };
/** A picture in glowing pixels. `rows` are strings; every character but a space is a lit pixel in `cols[char]`. */
export function pixels(m, rows, cols, s, z = 0, d = .5, em = 1.7) { const H = rows.length, W = rows[0].length; rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === ' ') return; m.p({ type: T.lamp, em, col: cols[ch], lit: 0, flood: 0 }); m.box((i - (W - 1) / 2) * s, (H - 1 - j) * s, z, s * .86, s * .86, d); })); }
