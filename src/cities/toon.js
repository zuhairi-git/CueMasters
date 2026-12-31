// What the Toon Town cities share: the toy-box colours and a few props drawn the same way everywhere.
import { Mesh, T } from './kit.js';
export const C = { red: '#ff5a6e', yel: '#ffd23f', blue: '#3693e8', cyan: '#8fdcff', mint: '#7fe3b4', pink: '#ff8fc0', orange: '#ff9233', white: '#fffdf5', violet: '#9a5cf0', wood: '#c2763c', dark: '#7b4a2a', sand: '#ffe08a', green: '#39ad50', leaf: '#6fd35a', ink: '#33255c' };
export const flat = () => new Mesh(false);
export const paint = (m, c) => m.paint(c, T.plain);
/** A ball squashed to sx, sy, sz. */
export const blob = (m, x, y, z, sx, sy = sx, sz = sx, seg = 18, ry = 0, rz = 0) => m.at(x, y, z, () => m.ball(0, 0, 0, 1, seg, 1), ry, [sx, sy, sz], rz);
export const cloud = (list, c = '#ffffff') => { const m = flat(); paint(m, c); for (const [x, y, r] of list) m.ball(x, y, 0, r, 20, .82); return m; };
export const clouds = (c, spots, speed = 1.4) => [cloud([[-14, 0, 9], [-2, 4, 13], [13, 2, 10], [24, -1, 6], [-25, -2, 6]], c), cloud([[-9, 0, 7], [2, 3, 10], [12, 0, 7]], c)].map((mesh, j) => ({ mesh, at: t => spots.filter((_, i) => i % 2 === j).map(([x, y, z, s], i) => [((x + t * (speed + j * .5) + 420) % 840) - 420, y + Math.sin(t * .2 + i) * 2, z, s]).map(([x, y, z, s]) => { const g = new Float32Array(16); g[0] = g[5] = g[10] = s; g[12] = x; g[13] = y; g[14] = z; g[15] = 1; return g; }) }));
/** Two eyes and a smile on a surface facing the viewer. */
export function face(m, y, z, s, { gap = 1, smile = 1, blush = C.pink } = {}) {
  for (const q of [-1, 1]) { paint(m, C.white); blob(m, q * 2.1 * s * gap, y, z, 1.25 * s, 1.7 * s, .5 * s); paint(m, '#241663'); blob(m, q * 1.95 * s * gap, y - .1 * s, z + .42 * s, .72 * s, 1.05 * s, .3 * s); paint(m, C.white); blob(m, q * 1.95 * s * gap + .28 * s, y + .4 * s, z + .72 * s, .26 * s, .3 * s, .14 * s, 10); if (blush) { paint(m, blush); blob(m, q * 4.1 * s * gap, y - 2.4 * s, z - .25 * s, 1 * s, .62 * s, .35 * s); } }
  paint(m, '#241663'); let p; for (let i = 0; i <= 12; i++) { const a = Math.PI * (1.12 + .76 * i / 12), o = [Math.cos(a) * 2.5 * s * smile, y - 1.4 * s + Math.sin(a) * 2 * s, z + .35 * s]; if (p) m.bar(p, o, .26 * s); p = o; }
}
/** A hanging rope bridge with planks. */
export function bridge(m, a, b, sag, w = 2.2) { const n = Math.max(8, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 2.4)), at = q => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q - sag * Math.sin(Math.PI * q), a[2] + (b[2] - a[2]) * q]; let p; for (let i = 0; i <= n; i++) { const o = at(i / n); paint(m, i % 2 ? C.wood : '#d98d4e'); m.box(o[0], o[1], o[2], 1.9, .4, w * 2); if (p) { paint(m, C.dark); for (const q of [-w, w]) { m.bar([p[0], p[1] + 3, p[2] + q], [o[0], o[1] + 3, o[2] + q], .2); if (i % 2) m.bar([o[0], o[1], o[2] + q], [o[0], o[1] + 3, o[2] + q], .14); } } p = o; } }
/** A billiard ball with its number disc turned to the viewer. */
export function eightBall(m, x, y, z, r) { paint(m, C.ink); m.ball(x, y, z, r, 28); paint(m, C.white); blob(m, x, y + r * .1, z + r * .72, r * .5, r * .5, r * .3, 20); paint(m, '#241663'); m.ring(x, y - r * .07, z + r * 1.07, r * .13, r * .045, 16); m.ring(x, y + r * .24, z + r * 1.05, r * .11, r * .045, 16); }
